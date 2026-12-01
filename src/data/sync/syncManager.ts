/**
 * Dueño del ciclo de vida de la sincronización:
 *  - escucha conectividad (NetInfo) y estado de la app (AppState)
 *  - temporizador periódico SOLO mientras la app está en primer plano y con red
 *  - sincroniza en cuanto vuelve la red o hay datos nuevos
 *
 * dispose() libera TODOS los listeners, timers y peticiones en vuelo.
 * Lo crea y lo destruye <SyncProvider> (src/viewmodels/SyncProvider.tsx).
 */
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { AppState, type AppStateStatus, type NativeEventSubscription } from 'react-native';

import { onDataChanged } from '../dataEvents';
import type { SyncEngine } from './syncEngine';

export type SyncPhase = 'disabled' | 'idle' | 'syncing' | 'offline' | 'error' | 'unauthorized';

export interface SyncStatus {
  phase: SyncPhase;
  online: boolean;
  pending: number;
  lastSyncAt: string | null;
  message: string | null;
}

const INTERVAL_MS = 60_000;
const DEBOUNCE_MS = 1_500;

export class SyncManager {
  private status: SyncStatus = { phase: 'idle', online: false, pending: 0, lastSyncAt: null, message: null };
  private readonly listeners = new Set<(s: SyncStatus) => void>();
  private netUnsubscribe: (() => void) | null = null;
  private appStateSub: NativeEventSubscription | null = null;
  private dataUnsubscribe: (() => void) | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private inFlight: AbortController | null = null;
  private appState: AppStateStatus = (AppState.currentState as AppStateStatus | null) ?? 'active';
  private disposed = false;

  constructor(
    private readonly engine: SyncEngine,
    private readonly enabled: boolean,
    private readonly pendingCount: () => Promise<number>,
  ) {
    if (!enabled) this.status = { ...this.status, phase: 'disabled' };
  }

  start(): void {
    this.netUnsubscribe = NetInfo.addEventListener(this.handleNet);
    this.appStateSub = AppState.addEventListener('change', this.handleAppState);
    this.dataUnsubscribe = onDataChanged(this.handleDataChanged);
    void NetInfo.fetch()
      .then(this.handleNet)
      .catch(() => this.update({ online: false }));
    this.refreshTimer();
    void this.refreshPending();
  }

  dispose(): void {
    this.disposed = true;
    this.netUnsubscribe?.();
    this.appStateSub?.remove();
    this.dataUnsubscribe?.();
    if (this.interval) clearInterval(this.interval);
    if (this.debounce) clearTimeout(this.debounce);
    this.inFlight?.abort();
    this.netUnsubscribe = null;
    this.appStateSub = null;
    this.dataUnsubscribe = null;
    this.interval = null;
    this.debounce = null;
    this.inFlight = null;
    this.listeners.clear();
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  subscribe(listener: (s: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Sincroniza ahora (botón "Sincronizar"). Nunca lanza. */
  async syncNow(): Promise<void> {
    if (this.disposed || !this.enabled || this.inFlight) return;
    if (!this.status.online) {
      this.update({ phase: 'offline', message: 'Sin conexión. Los datos están guardados en el teléfono.' });
      return;
    }
    const controller = new AbortController();
    this.inFlight = controller;
    this.update({ phase: 'syncing', message: null });
    const outcome = await this.engine.runOnce(controller.signal);
    if (this.inFlight === controller) this.inFlight = null;
    if (this.disposed || controller.signal.aborted) return;
    switch (outcome.kind) {
      case 'synced':
        this.update({ phase: 'idle', pending: outcome.pending, lastSyncAt: new Date().toISOString(), message: null });
        break;
      case 'offline':
        this.update({ phase: 'offline', pending: outcome.pending, message: outcome.message });
        break;
      case 'unauthorized':
        this.update({ phase: 'unauthorized', pending: outcome.pending, message: outcome.message });
        break;
      case 'error':
        this.update({ phase: 'error', pending: outcome.pending, message: outcome.message });
        break;
    }
  }

  private readonly handleNet = (state: NetInfoState): void => {
    const online = state.isConnected === true && state.isInternetReachable !== false;
    const wasOnline = this.status.online;
    this.update({ online, ...(online ? {} : this.enabled ? { phase: 'offline' as const } : {}) });
    if (!online) this.inFlight?.abort(); // corte de red: cancelar y dejar el outbox intacto
    this.refreshTimer();
    if (online && !wasOnline) void this.syncNow();
  };

  private readonly handleAppState = (next: AppStateStatus): void => {
    const cameToForeground = this.appState !== 'active' && next === 'active';
    this.appState = next;
    this.refreshTimer();
    if (cameToForeground) void this.syncNow();
  };

  private readonly handleDataChanged = (): void => {
    void this.refreshPending();
    if (this.inFlight || !this.enabled) return; // cambios aplicados por el propio pull
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = null;
      void this.syncNow();
    }, DEBOUNCE_MS);
  };

  /** El timer solo corre en primer plano y con red: no gasta batería en segundo plano. */
  private refreshTimer(): void {
    const shouldRun = !this.disposed && this.enabled && this.status.online && this.appState === 'active';
    if (shouldRun && !this.interval) {
      this.interval = setInterval(() => void this.syncNow(), INTERVAL_MS);
    } else if (!shouldRun && this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  private async refreshPending(): Promise<void> {
    try {
      const pending = await this.pendingCount();
      this.update({ pending });
    } catch {
      // La base aún no abre: se reintenta en el siguiente cambio.
    }
  }

  private update(patch: Partial<SyncStatus>): void {
    if (this.disposed) return;
    this.status = { ...this.status, ...patch };
    for (const l of [...this.listeners]) l(this.status);
  }
}
