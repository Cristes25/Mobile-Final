import { type ReactNode } from 'react';

import type * as Real from '../../src/viewmodels/SyncProvider';
import { previewOffline } from './fixtures';

export function SyncProvider({ children }: { enabled: boolean; children: ReactNode }) {
  return <>{children}</>;
}

export const useSync: typeof Real.useSync = () => ({
  status: previewOffline
    ? { phase: 'offline', online: false, pending: 3, lastSyncAt: '2026-12-03T17:40:00Z', message: null }
    : { phase: 'idle', online: true, pending: 0, lastSyncAt: '2026-12-03T17:58:00Z', message: null },
  syncNow: () => undefined,
});
