import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { Role, Session } from '../domain/types';
import { apiBaseUrl } from '../data/remote/apiClient';
import { login as loginRemote, logoutRemote } from '../data/remote/authApi';
import { clearSession, loadSession, saveSession } from '../data/secure/secureStorage';

export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; session: Session };

interface SessionContextValue {
  state: SessionState;
  serverConfigured: boolean;
  /** Devuelve null si todo salió bien, o un mensaje de error para mostrar. */
  login(username: string, pin: string): Promise<string | null>;
  startLocalMode(name: string): Promise<string | null>;
  logout(): Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    loadSession()
      .then((session) => {
        if (alive) setState(session ? { status: 'signedIn', session } : { status: 'signedOut' });
      })
      .catch(() => {
        if (alive) setState({ status: 'signedOut' });
      });
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback(async (username: string, pin: string) => {
    const res = await loginRemote(username.trim().toLowerCase(), pin);
    if (!res.ok) {
      if (res.kind === 'offline' || res.kind === 'timeout') {
        return 'No hay conexión con el servidor. Para el primer inicio necesitas internet, o usa el modo "solo este teléfono".';
      }
      return res.message;
    }
    const session: Session = { username: res.data.username, role: res.data.role, localOnly: false };
    try {
      await saveSession(session, res.data.token);
    } catch {
      return 'No se pudo guardar la sesión de forma segura en este teléfono.';
    }
    setState({ status: 'signedIn', session });
    return null;
  }, []);

  const startLocalMode = useCallback(async (name: string) => {
    const username = name.trim();
    if (username.length < 2) return 'Escribe tu nombre (mínimo 2 letras).';
    const role: Role = 'dueno';
    const session: Session = { username, role, localOnly: true };
    try {
      await saveSession(session, null);
    } catch {
      return 'No se pudo guardar la sesión de forma segura en este teléfono.';
    }
    setState({ status: 'signedIn', session });
    return null;
  }, []);

  const logout = useCallback(async () => {
    if (state.status === 'signedIn' && !state.session.localOnly) await logoutRemote();
    await clearSession().catch(() => undefined);
    setState({ status: 'signedOut' });
  }, [state]);

  const value = useMemo(
    () => ({ state, serverConfigured: apiBaseUrl() !== null, login, startLocalMode, logout }),
    [state, login, startLocalMode, logout],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de <SessionProvider>');
  return ctx;
}

/** Atajo para pantallas que solo existen con sesión iniciada. */
export function useSignedInSession(): Session {
  const { state } = useSession();
  if (state.status !== 'signedIn') throw new Error('Se requiere sesión iniciada');
  return state.session;
}
