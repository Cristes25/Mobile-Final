import { type ReactNode } from 'react';

import type * as Real from '../../src/viewmodels/SessionProvider';
import type { Session } from '../../src/domain/types';
import { previewRole, previewSignedOut } from './fixtures';

const NAMES = { dueno: 'Don Julio', bodega: 'Ernesto', caja: 'Martha' } as const;
const session: Session = { username: NAMES[previewRole], role: previewRole, localOnly: false };
const noop = async () => null;

export function SessionProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export const useSession: typeof Real.useSession = () => ({
  state: previewSignedOut ? { status: 'signedOut' } : { status: 'signedIn', session },
  serverConfigured: true,
  login: noop,
  startLocalMode: noop,
  logout: async () => undefined,
});

export const useSignedInSession: typeof Real.useSignedInSession = () => session;
