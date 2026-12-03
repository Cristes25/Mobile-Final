import { useCallback, useState } from 'react';

import { computeColdRoomStock, computeDailySummary } from '../domain/calculations';
import { businessDateOf, greetingFor } from '../domain/money';
import { getStorageProtection } from '../data/db/database';
import * as repo from '../data/repositories/localRepository';
import { useOwnerLock } from './OwnerLockProvider';
import { useSignedInSession } from './SessionProvider';
import { useSync } from './SyncProvider';
import { useLocalQuery } from './useLocalQuery';

export function useDashboardViewModel() {
  const session = useSignedInSession();
  const { status: sync, syncNow } = useSync();
  const lock = useOwnerLock();
  const today = businessDateOf();
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const unlockProfit = useCallback(async () => {
    setUnlockError(await lock.unlock());
  }, [lock]);

  const { state, reload } = useLocalQuery(async () => {
    const [products, movements, sales, closing, protection, receptions] = await Promise.all([
      repo.listProducts(),
      repo.listMovementsLight(),
      repo.listSales(today),
      repo.getClosing(today),
      getStorageProtection(),
      repo.listReceptions(today),
    ]);
    return {
      summary: computeDailySummary(today, products, movements, sales, receptions),
      stock: computeColdRoomStock(products, movements),
      closed: closing !== null,
      productCount: products.length,
      protection,
    };
  }, [today]);

  return {
    state,
    reload,
    today,
    greeting: greetingFor(),
    session,
    sync,
    syncNow,
    canSeeMoney: session.role === 'dueno' || session.role === 'caja',
    canSeeProfit: session.role === 'dueno',
    profitUnlocked: lock.unlocked,
    unlockProfit,
    unlockError,
  };
}
