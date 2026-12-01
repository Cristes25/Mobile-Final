import { useCallback, useEffect, useRef, useState } from 'react';

import { cashDifferenceCents, computeDailySummary } from '../domain/calculations';
import { businessDateOf, parseCordobasToCents } from '../domain/money';
import type { DailyClosing } from '../domain/types';
import * as repo from '../data/repositories/localRepository';
import { useOwnerLock } from './OwnerLockProvider';
import type { SubmitState } from './screenState';
import { useSignedInSession } from './SessionProvider';
import { useLocalQuery } from './useLocalQuery';

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Cierre del día: reemplaza la suma a mano del cuaderno.
 * Protegido con biometría (OwnerLock).
 */
export function useClosingViewModel() {
  const session = useSignedInSession();
  const lock = useOwnerLock();
  const today = businessDateOf();
  const [date, setDate] = useState(today);
  const [cashCounted, setCashCounted] = useState('');
  const [notes, setNotes] = useState('');
  const [submit, setSubmit] = useState<SubmitState>({ status: 'editing' });
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const { state } = useLocalQuery(async () => {
    const [products, movements, sales, closing] = await Promise.all([
      repo.listProducts(),
      repo.listMovementsLight(),
      repo.listSales(date),
      repo.getClosing(date),
    ]);
    return { live: computeDailySummary(date, products, movements, sales), closing };
  }, [date]);

  // Al cambiar de día, limpiar el formulario.
  useEffect(() => {
    setCashCounted('');
    setNotes('');
    setSubmit({ status: 'editing' });
  }, [date]);

  const data = state.status === 'success' || state.status === 'offline' ? state.data : null;
  const parsedCash = parseCordobasToCents(cashCounted);
  const cashDiff = data && parsedCash !== null ? cashDifferenceCents(data.live, parsedCash) : null;

  const unlock = useCallback(async () => {
    const msg = await lock.unlock();
    if (alive.current) setUnlockError(msg);
  }, [lock]);

  const closeDay = useCallback(async () => {
    if (!data) return;
    if (parsedCash === null) {
      setSubmit({ status: 'error', message: 'Escribe el efectivo contado en caja.' });
      return;
    }
    setSubmit({ status: 'saving' });
    const closing: DailyClosing = {
      businessDate: date,
      cashCountedCents: parsedCash,
      notes: notes.trim().slice(0, 1000),
      closedBy: session.username,
      closedAt: new Date().toISOString(),
      summary: data.live,
    };
    try {
      await repo.saveClosing(closing);
      if (alive.current) setSubmit({ status: 'saved', message: 'Día cerrado y guardado.' });
    } catch {
      if (alive.current) setSubmit({ status: 'error', message: 'No se pudo guardar el cierre.' });
    }
  }, [data, parsedCash, date, notes, session]);

  return {
    locked: !lock.unlocked,
    unlock,
    unlockError,
    state,
    date,
    isToday: date === today,
    previousDay: () => setDate((d) => shiftDate(d, -1)),
    nextDay: () => setDate((d) => (d >= today ? d : shiftDate(d, 1))),
    cashCounted,
    setCashCounted,
    notes,
    setNotes,
    cashDiff,
    submit,
    closeDay,
  };
}
