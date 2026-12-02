import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { computeOrderSuggestion, formatOrderMessage } from '../domain/calculations';
import { amountCents, businessDateOf, shiftDate } from '../domain/money';
import * as repo from '../data/repositories/localRepository';
import { shareText } from '../hardware/share';
import { useOwnerLock } from './OwnerLockProvider';
import { useLocalQuery } from './useLocalQuery';

/**
 * Dueño: cuánto pedir a los mataderos. Protegido con biometría (muestra costos).
 * El dueño puede ajustar cada cantidad antes de enviar el pedido por WhatsApp.
 */
export function useOrderViewModel() {
  const lock = useOwnerLock();
  const today = businessDateOf();

  const { state, reload } = useLocalQuery(async () => {
    const settings = await repo.getOrderSettings();
    const [products, movements, sales] = await Promise.all([
      repo.listProducts(),
      repo.listMovementsLight(),
      repo.listSalesBetween(shiftDate(today, -settings.lookbackDays), shiftDate(today, -1)),
    ]);
    return {
      suggestion: computeOrderSuggestion(today, products, movements, sales, settings),
      costByProduct: new Map(products.map((p) => [p.id, p.costPerLbCents])),
    };
  }, [today]);

  const data = state.status === 'success' || state.status === 'offline' ? state.data : null;

  // Ajustes manuales del dueño (productId → libras). Se descartan al recalcular la sugerencia.
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [coverDays, setCoverDays] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Solo cuando cambia la configuración guardada (no en cada recarga de datos).
  const savedCoverDays = data?.suggestion.settings.coverDays;
  useEffect(() => {
    if (savedCoverDays !== undefined) setCoverDays(String(savedCoverDays));
  }, [savedCoverDays]);

  const lines = useMemo(() => {
    if (!data) return [];
    return data.suggestion.lines.map((l) => {
      const raw = overrides[l.productId];
      const parsed = raw === undefined ? l.suggestedLb : Number(raw.replace(',', '.'));
      const orderLb = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : l.suggestedLb;
      return {
        ...l,
        orderText: raw ?? String(l.suggestedLb),
        orderLb,
        orderCostCents: amountCents(orderLb, data.costByProduct.get(l.productId) ?? 0),
        adjusted: raw !== undefined && orderLb !== l.suggestedLb,
      };
    });
  }, [data, overrides]);

  const totalLb = lines.reduce((s, l) => s + l.orderLb, 0);
  const totalCostCents = lines.reduce((s, l) => s + l.orderCostCents, 0);

  const setLine = useCallback((productId: string, text: string) => {
    setOverrides((o) => ({ ...o, [productId]: text.replace(/[^\d.,]/g, '').slice(0, 7) }));
  }, []);

  const resetLines = useCallback(() => setOverrides({}), []);

  const saveCoverDays = useCallback(async () => {
    const n = Number(coverDays);
    if (!Number.isInteger(n) || n < 1 || n > 30) {
      setMessage('Los días deben ser un número entre 1 y 30.');
      return;
    }
    try {
      const current = await repo.getOrderSettings();
      await repo.saveOrderSettings({ ...current, coverDays: n });
      if (alive.current) {
        setOverrides({});
        setMessage(null);
      }
    } catch {
      if (alive.current) setMessage('No se pudo guardar la configuración.');
    }
  }, [coverDays]);

  const share = useCallback(async () => {
    const text = formatOrderMessage(
      lines.map((l) => ({ productName: l.productName, pounds: l.orderLb })),
      deliveryNote.trim(),
    );
    if (!text) {
      setMessage('No hay nada que pedir: todas las cantidades están en 0.');
      return;
    }
    const res = await shareText(text, 'Pedido de carne');
    if (alive.current) setMessage(res.ok ? null : res.message);
  }, [lines, deliveryNote]);

  const unlock = useCallback(async () => {
    const msg = await lock.unlock();
    if (alive.current) setUnlockError(msg);
  }, [lock]);

  return {
    locked: !lock.unlocked,
    unlock,
    unlockError,
    state,
    reload,
    suggestion: data?.suggestion ?? null,
    lines,
    totalLb,
    totalCostCents,
    setLine,
    resetLines,
    coverDays,
    setCoverDays,
    saveCoverDays,
    deliveryNote,
    setDeliveryNote,
    share,
    message,
  };
}
