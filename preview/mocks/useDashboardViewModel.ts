import type * as Real from '../../src/viewmodels/useDashboardViewModel';
import { useSync } from './SyncProvider';
import { useSignedInSession } from './SessionProvider';
import { previewLocked, products, stock, summary, TODAY } from './fixtures';
import { ok, noopAsync } from './state';

export const useDashboardViewModel: typeof Real.useDashboardViewModel = () => {
  const session = useSignedInSession();
  const { status, syncNow } = useSync();
  return {
    state: ok({
      summary,
      stock,
      closed: false,
      productCount: products.length,
      protection: { recordEncryption: true, fileEncryption: true },
    }),
    reload: noopAsync,
    today: TODAY,
    greeting: 'Buenos días',
    session,
    sync: status,
    syncNow,
    canSeeMoney: session.role !== 'bodega',
    canSeeProfit: session.role === 'dueno',
    profitUnlocked: !previewLocked,
    unlockProfit: noopAsync,
    unlockError: null,
  };
};
