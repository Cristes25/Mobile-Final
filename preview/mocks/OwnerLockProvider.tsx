import { type ReactNode } from 'react';

import type * as Real from '../../src/viewmodels/OwnerLockProvider';
import { previewLocked } from './fixtures';

export function OwnerLockProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export const useOwnerLock: typeof Real.useOwnerLock = () => ({
  unlocked: !previewLocked,
  unlock: async () => null,
  lock: () => undefined,
});
