import { useCallback, useEffect, useRef, useState } from 'react';

import { amountCents, businessDateOf, parseCordobasToCents, parsePounds } from '../domain/money';
import type { PaymentMethod, Product, Sale } from '../domain/types';
import * as repo from '../data/repositories/localRepository';
import { newId } from './ids';
import type { SubmitState } from './screenState';
import { useSignedInSession } from './SessionProvider';
import { useLocalQuery } from './useLocalQuery';

export function useSalesViewModel() {
  const today = businessDateOf();
  const { state, reload } = useLocalQuery(async () => {
    const [products, sales] = await Promise.all([repo.listProducts(), repo.listSales(today)]);
    const names = new Map(products.map((p) => [p.id, p.name]));
    const rows = sales.map((s) => ({ ...s, productName: names.get(s.productId) ?? '—', totalCents: amountCents(s.pounds, s.unitPriceCents) }));
    return {
      sales: rows,
      totalCents: rows.reduce((s, r) => s + r.totalCents, 0),
      cashCents: rows.filter((r) => r.paymentMethod === 'efectivo').reduce((s, r) => s + r.totalCents, 0),
      soldLb: rows.reduce((s, r) => s + r.pounds, 0),
    };
  }, [today]);
  return { state, reload, today };
}

export function useSaleFormViewModel() {
  const session = useSignedInSession();
  const { state: productsState } = useLocalQuery(async () => (await repo.listProducts()).filter((p) => p.active), []);
  const products = productsState.status === 'success' || productsState.status === 'offline' ? productsState.data : [];

  const [productId, setProductId] = useState<string | null>(null);
  const [pounds, setPounds] = useState('');
  const [price, setPrice] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('efectivo');
  const [submit, setSubmit] = useState<SubmitState>({ status: 'editing' });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const product: Product | undefined = products.find((p) => p.id === productId);
  const parsedPounds = parsePounds(pounds);
  const parsedPrice = parseCordobasToCents(price);

  const selectProduct = useCallback(
    (id: string) => {
      setProductId(id);
      const p = products.find((x) => x.id === id);
      if (p) setPrice((p.pricePerLbCents / 100).toFixed(2));
    },
    [products],
  );

  const errors = {
    product: product ? null : 'Elige un producto.',
    pounds: parsedPounds ? null : 'Escribe las libras.',
    price: parsedPrice !== null && parsedPrice > 0 ? null : 'Escribe el precio por libra.',
  };
  const valid = !errors.product && !errors.pounds && !errors.price;

  /** Deja el formulario listo para la siguiente venta (conserva el aviso "Venta guardada"). */
  const reset = useCallback(() => {
    setProductId(null);
    setPounds('');
    setPrice('');
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    if (!valid || !product || !parsedPounds || parsedPrice === null) {
      setSubmit({ status: 'error', message: 'Revisa los campos marcados.' });
      return false;
    }
    setSubmit({ status: 'saving' });
    const now = new Date();
    const sale: Sale = {
      id: newId(),
      productId: product.id,
      pounds: parsedPounds,
      unitPriceCents: parsedPrice,
      unitCostCents: product.costPerLbCents,
      paymentMethod: method,
      recordedBy: session.username,
      businessDate: businessDateOf(now),
      createdAt: now.toISOString(),
    };
    try {
      await repo.addSale(sale);
      if (alive.current) setSubmit({ status: 'saved', message: 'Venta guardada.' });
      return true;
    } catch {
      if (alive.current) setSubmit({ status: 'error', message: 'No se pudo guardar la venta.' });
      return false;
    }
  }, [valid, product, parsedPounds, parsedPrice, method, session]);

  return {
    productsState,
    products,
    fields: { productId, pounds, price, method },
    set: { selectProduct, setPounds, setPrice, setMethod },
    errors,
    totalCents: parsedPounds && parsedPrice ? amountCents(parsedPounds, parsedPrice) : null,
    submit,
    save,
    reset,
  };
}
