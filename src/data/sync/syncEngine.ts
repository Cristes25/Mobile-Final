/**
 * Motor de sincronización offline-first (sin dependencias de React ni de la red real:
 * todo se inyecta para poder probarlo con dobles, ver src/__tests__/syncEngine.test.ts).
 *
 *   1. PUSH: sube el outbox en lotes; borra solo lo que el servidor aceptó.
 *   2. PULL: baja cambios de otros teléfonos (bodega ↔ caja ↔ dueño) desde el último cursor.
 *
 * Si la red falla en cualquier punto, NADA se pierde: el outbox queda intacto
 * y se reintenta en el siguiente ciclo.
 */
import type { ApiResult } from '../remote/apiClient';
import type { PullResponse, PushResponse } from '../remote/syncApi';
import type { OutboxItem, SyncChange } from '../repositories/syncTypes';
import { isValidChange } from './validation';

export interface SyncStore {
  peekOutbox(limit: number): Promise<OutboxItem[]>;
  removeFromOutbox(seqs: number[]): Promise<void>;
  markOutboxAttempt(seqs: number[]): Promise<void>;
  applyRemoteChanges(changes: SyncChange[]): Promise<void>;
  getSyncState(key: string): Promise<string | null>;
  setSyncState(key: string, value: string): Promise<void>;
  pendingOutboxCount(): Promise<number>;
}

export interface SyncRemote {
  pushChanges(changes: SyncChange[], signal?: AbortSignal): Promise<ApiResult<PushResponse>>;
  pullChanges(since: number, signal?: AbortSignal): Promise<ApiResult<PullResponse>>;
}

export type SyncOutcome =
  | { kind: 'synced'; pushed: number; pulled: number; pending: number }
  | { kind: 'offline'; pending: number; message: string }
  | { kind: 'unauthorized'; pending: number; message: string }
  | { kind: 'error'; pending: number; message: string };

const CURSOR_KEY = 'pull_cursor';
const MAX_ROUNDS = 20; // tope de lotes por ciclo para no bloquear la app

export class SyncEngine {
  constructor(
    private readonly store: SyncStore,
    private readonly remote: SyncRemote,
    private readonly batchSize = 50,
  ) {}

  async runOnce(signal?: AbortSignal): Promise<SyncOutcome> {
    let pushed = 0;
    let pulled = 0;
    try {
      // ---- PUSH ----
      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (signal?.aborted) break;
        const batch = await this.store.peekOutbox(this.batchSize);
        if (batch.length === 0) break;
        const res = await this.remote.pushChanges(
          batch.map((b) => b.change),
          signal,
        );
        if (!res.ok) {
          await this.store.markOutboxAttempt(batch.map((b) => b.seq));
          return this.failure(res.kind, res.message);
        }
        const accepted = new Set(res.data.accepted);
        const done = batch.filter((b) => accepted.has(`${b.change.entity}:${b.change.id}`)).map((b) => b.seq);
        // Rechazados de forma definitiva (p. ej. rol sin permiso) también salen del outbox
        // para no bloquear la cola; quedan guardados localmente.
        const rejected = new Set(res.data.rejected.map((r) => r.key));
        const dropped = batch.filter((b) => rejected.has(`${b.change.entity}:${b.change.id}`)).map((b) => b.seq);
        await this.store.removeFromOutbox([...done, ...dropped]);
        pushed += done.length;
        if (done.length + dropped.length < batch.length) break; // el resto se reintenta luego
      }

      // ---- PULL ----
      let cursor = Number((await this.store.getSyncState(CURSOR_KEY)) ?? '0') || 0;
      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (signal?.aborted) break;
        const res = await this.remote.pullChanges(cursor, signal);
        if (!res.ok) return this.failure(res.kind, res.message);
        const valid = res.data.changes.filter(isValidChange);
        await this.store.applyRemoteChanges(valid);
        pulled += valid.length;
        cursor = res.data.cursor;
        await this.store.setSyncState(CURSOR_KEY, String(cursor));
        if (!res.data.hasMore) break;
      }

      return { kind: 'synced', pushed, pulled, pending: await this.safePending() };
    } catch (error) {
      // Error local (p. ej. la base no abrió). Nunca se propaga a la UI como excepción.
      return {
        kind: 'error',
        pending: await this.safePending(),
        message: error instanceof Error ? error.message : 'Error desconocido al sincronizar.',
      };
    }
  }

  private async failure(kind: string, message: string): Promise<SyncOutcome> {
    const pending = await this.safePending();
    if (kind === 'offline' || kind === 'timeout' || kind === 'not_configured') {
      return { kind: 'offline', pending, message };
    }
    if (kind === 'unauthorized') return { kind: 'unauthorized', pending, message };
    return { kind: 'error', pending, message };
  }

  private async safePending(): Promise<number> {
    try {
      return await this.store.pendingOutboxCount();
    } catch {
      return 0;
    }
  }
}
