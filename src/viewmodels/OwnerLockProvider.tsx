import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { authenticateOwner } from '../hardware/biometrics';

interface OwnerLockValue {
  unlocked: boolean;
  /** Pide huella/rostro. Devuelve null si se desbloqueó o el mensaje de error. */
  unlock(): Promise<string | null>;
  lock(): void;
}

const OwnerLockContext = createContext<OwnerLockValue | null>(null);

/**
 * Candado de costos y ganancias. Se vuelve a cerrar automáticamente cuando la
 * app pasa a segundo plano (otra persona podría tomar el teléfono).
 */
export function OwnerLockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') setUnlocked(false);
    });
    return () => sub.remove();
  }, []);

  const unlock = useCallback(async () => {
    const res = await authenticateOwner('Verifica tu identidad para ver costos y ganancias');
    if (res.ok) {
      setUnlocked(true);
      return null;
    }
    return res.message;
  }, []);

  const lock = useCallback(() => setUnlocked(false), []);

  const value = useMemo(() => ({ unlocked, unlock, lock }), [unlocked, unlock, lock]);
  return <OwnerLockContext.Provider value={value}>{children}</OwnerLockContext.Provider>;
}

export function useOwnerLock(): OwnerLockValue {
  const ctx = useContext(OwnerLockContext);
  if (!ctx) throw new Error('useOwnerLock debe usarse dentro de <OwnerLockProvider>');
  return ctx;
}
