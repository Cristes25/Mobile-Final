import { useCallback, useEffect, useRef, useState } from 'react';

import { receptionDifferenceLb } from '../domain/calculations';
import { businessDateOf, parsePounds } from '../domain/money';
import type { Reception } from '../domain/types';
import * as repo from '../data/repositories/localRepository';
import type { SubmitState } from './screenState';
import { useSignedInSession } from './SessionProvider';
import { useLocalQuery } from './useLocalQuery';

/** Caja: salidas de bodega de hoy, pendientes y ya confirmadas. */
export function useReceptionsViewModel() {
  const today = businessDateOf();
  const { state, reload } = useLocalQuery(async () => {
    const [products, movements, receptions] = await Promise.all([
      repo.listProducts(),
      repo.listMovementsLight(today),
      repo.listReceptions(today),
    ]);
    const names = new Map(products.map((p) => [p.id, p.name]));
    const byMovement = new Map(receptions.map((r) => [r.movementId, r]));
    const lines = movements
      .filter((m) => m.kind === 'salida')
      .map((m) => {
        const reception = byMovement.get(m.id) ?? null;
        return {
          movement: m,
          productName: names.get(m.productId) ?? '—',
          reception,
          differenceLb: reception ? receptionDifferenceLb(m, reception.receivedLb) : null,
        };
      });
    return {
      pending: lines.filter((l) => !l.reception),
      confirmed: lines.filter((l) => l.reception),
      shortLb: lines.reduce((s, l) => s + Math.max(0, l.differenceLb ?? 0), 0),
    };
  }, [today]);
  return { state, reload, today };
}

/** Caja confirma una salida: cuántas libras llegaron de verdad al mostrador. */
export function useReceptionFormViewModel(movementId: string) {
  const session = useSignedInSession();
  const { state } = useLocalQuery(async () => {
    const [movement, products, receptions] = await Promise.all([
      repo.getMovement(movementId),
      repo.listProducts(),
      repo.listReceptions(businessDateOf()),
    ]);
    const product = movement ? (products.find((p) => p.id === movement.productId) ?? null) : null;
    const already = receptions.find((r) => r.movementId === movementId) ?? null;
    return { movement: movement ? { ...movement, photoBase64: null } : null, product, already };
  }, [movementId]);

  const [received, setReceived] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submit, setSubmit] = useState<SubmitState>({ status: 'editing' });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const data = state.status === 'success' || state.status === 'offline' ? state.data : null;
  const movement = data?.movement ?? null;
  // Por defecto: lo que bodega dice que bajó.
  const receivedText = received ?? (movement ? String(movement.pounds) : '');
  const parsed = receivedText.trim() === '0' ? 0 : parsePounds(receivedText);
  const differenceLb = movement && parsed !== null ? receptionDifferenceLb(movement, parsed) : null;

  const save = useCallback(async (): Promise<boolean> => {
    if (!movement || parsed === null) {
      setSubmit({ status: 'error', message: 'Escribe las libras que recibiste (0 si no llegó nada).' });
      return false;
    }
    if (differenceLb !== null && differenceLb !== 0 && note.trim() === '') {
      setSubmit({ status: 'error', message: 'Hay diferencia con bodega: escribe una nota explicando qué pasó.' });
      return false;
    }
    setSubmit({ status: 'saving' });
    const reception: Reception = {
      id: movement.id,
      movementId: movement.id,
      productId: movement.productId,
      receivedLb: parsed,
      note: note.trim().slice(0, 500),
      recordedBy: session.username,
      businessDate: movement.businessDate,
      createdAt: new Date().toISOString(),
    };
    try {
      await repo.addReception(reception);
      if (alive.current) setSubmit({ status: 'saved', message: 'Recepción confirmada.' });
      return true;
    } catch (error) {
      if (alive.current) {
        setSubmit({
          status: 'error',
          message: error instanceof Error && error.message.includes('confirmada') ? error.message : 'No se pudo guardar.',
        });
      }
      return false;
    }
  }, [movement, parsed, differenceLb, note, session]);

  return {
    state,
    movement,
    productName: data?.product?.name ?? '—',
    already: data?.already ?? null,
    received: receivedText,
    setReceived: (v: string) => setReceived(v),
    note,
    setNote,
    differenceLb,
    invalid: receivedText !== '' && parsed === null,
    submit,
    save,
  };
}
