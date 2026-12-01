import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from './SessionProvider';

export type LoginState = { status: 'idle' } | { status: 'submitting' } | { status: 'error'; message: string };

export function useLoginViewModel() {
  const { login, startLocalMode, serverConfigured } = useSession();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [localName, setLocalName] = useState('');
  const [state, setState] = useState<LoginState>({ status: 'idle' });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // El PIN no se queda en memoria al salir de la pantalla.
    };
  }, []);

  const run = useCallback(async (action: () => Promise<string | null>) => {
    setState({ status: 'submitting' });
    const error = await action();
    if (!alive.current) return;
    setPin('');
    setState(error ? { status: 'error', message: error } : { status: 'idle' });
  }, []);

  const submitLogin = useCallback(() => {
    if (username.trim() === '' || !/^\d{4,8}$/.test(pin)) {
      setState({ status: 'error', message: 'Escribe tu usuario y un PIN de 4 a 8 dígitos.' });
      return;
    }
    void run(() => login(username, pin));
  }, [username, pin, login, run]);

  const submitLocal = useCallback(() => {
    void run(() => startLocalMode(localName));
  }, [localName, startLocalMode, run]);

  return {
    serverConfigured,
    username,
    setUsername,
    pin,
    setPin: (v: string) => setPin(v.replace(/\D/g, '').slice(0, 8)),
    localName,
    setLocalName,
    state,
    submitLogin,
    submitLocal,
  };
}
