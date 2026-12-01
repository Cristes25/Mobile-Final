import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

import * as repo from '../data/repositories/localRepository';
import { pullChanges, pushChanges } from '../data/remote/syncApi';
import { SyncEngine } from '../data/sync/syncEngine';
import { SyncManager, type SyncStatus } from '../data/sync/syncManager';

interface SyncContextValue {
  status: SyncStatus;
  syncNow(): void;
}

const initialStatus: SyncStatus = { phase: 'idle', online: false, pending: 0, lastSyncAt: null, message: null };
const SyncContext = createContext<SyncContextValue>({ status: initialStatus, syncNow: () => undefined });

/**
 * Crea UN SyncManager por sesión y lo destruye (dispose) al cerrar sesión o
 * desmontar: no quedan timers ni listeners de red vivos.
 */
export function SyncProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [status, setStatus] = useState<SyncStatus>(initialStatus);
  const managerRef = useRef<SyncManager | null>(null);

  useEffect(() => {
    const engine = new SyncEngine(repo, { pushChanges, pullChanges });
    const manager = new SyncManager(engine, enabled, repo.pendingOutboxCount);
    managerRef.current = manager;
    const unsubscribe = manager.subscribe(setStatus);
    manager.start();
    return () => {
      unsubscribe();
      manager.dispose();
      managerRef.current = null;
    };
  }, [enabled]);

  const syncNow = useCallback(() => {
    void managerRef.current?.syncNow();
  }, []);

  return <SyncContext.Provider value={{ status, syncNow }}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  return useContext(SyncContext);
}
