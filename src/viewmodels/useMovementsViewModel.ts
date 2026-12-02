import { useCallback, useEffect, useRef, useState } from 'react';

import { computeColdRoomStock, validateUnload } from '../domain/calculations';
import { amountCents, businessDateOf, parseCordobasToCents, parsePounds } from '../domain/money';
import type { Movement, MovementKind, Product } from '../domain/types';
import * as repo from '../data/repositories/localRepository';
import { takeEvidencePhoto } from '../hardware/camera';
import type { SubmitState } from './screenState';
import { useSignedInSession } from './SessionProvider';
import { useLocalQuery } from './useLocalQuery';
import { newId } from './ids';

export const COLD_ROOMS = ['Cuarto frío 1', 'Cuarto frío 2'] as const;

/** Lista de movimientos del día (cuaderno de bodega digital). */
export function useMovementsViewModel() {
  const today = businessDateOf();
  const { state, reload } = useLocalQuery(async () => {
    const [products, movements, receptions] = await Promise.all([
      repo.listProducts(),
      repo.listMovementsLight(),
      repo.listReceptions(today),
    ]);
    const names = new Map(products.map((p) => [p.id, p.name]));
    const received = new Map(receptions.map((r) => [r.movementId, r]));
    const todays = movements.filter((m) => m.businessDate === today);
    return {
      movements: todays.map((m) => ({
        ...m,
        productName: names.get(m.productId) ?? '—',
        reception: received.get(m.id) ?? null,
      })),
      stock: computeColdRoomStock(products, movements),
      unloadedLb: todays.filter((m) => m.kind === 'salida').reduce((s, m) => s + m.pounds, 0),
      receivedLb: todays.filter((m) => m.kind === 'entrada').reduce((s, m) => s + m.pounds, 0),
    };
  }, [today]);
  return { state, reload, today };
}

/** Detalle de un movimiento (incluye la foto, que solo se carga aquí). */
export function useMovementDetailViewModel(id: string) {
  return useLocalQuery(async () => {
    const [movement, products] = await Promise.all([repo.getMovement(id), repo.listProducts()]);
    const product = movement ? products.find((p) => p.id === movement.productId) ?? null : null;
    return { movement, product };
  }, [id]);
}

/** Formulario de entrada o salida del cuarto frío. */
export function useMovementFormViewModel(kind: MovementKind) {
  const session = useSignedInSession();
  const { state: productsState } = useLocalQuery(async () => {
    const [products, movements] = await Promise.all([repo.listProducts(), repo.listMovementsLight()]);
    return { products: products.filter((p) => p.active), stock: computeColdRoomStock(products, movements) };
  }, []);

  const [productId, setProductId] = useState<string | null>(null);
  const [coldRoom, setColdRoom] = useState<string>(COLD_ROOMS[0]);
  const [pounds, setPounds] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [submit, setSubmit] = useState<SubmitState>({ status: 'editing' });
  const [confirmNegative, setConfirmNegative] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const data = productsState.status === 'success' || productsState.status === 'offline' ? productsState.data : null;
  const product: Product | undefined = data?.products.find((p) => p.id === productId);

  const selectProduct = useCallback(
    (id: string) => {
      setProductId(id);
      setConfirmNegative(false);
      const p = data?.products.find((x) => x.id === id);
      if (p) setUnitCost((p.costPerLbCents / 100).toFixed(2));
    },
    [data],
  );

  const parsedPounds = parsePounds(pounds);
  const parsedCost = parseCordobasToCents(unitCost);
  const stockWarning =
    kind === 'salida' && product && parsedPounds && data ? validateUnload(data.stock, product.id, parsedPounds) : null;

  const errors = {
    product: product ? null : 'Elige un producto.',
    pounds: parsedPounds ? null : 'Escribe las libras (mayor que 0).',
    cost: parsedCost !== null && parsedCost > 0 ? null : 'Escribe el costo por libra.',
  };
  const valid = !errors.product && !errors.pounds && !errors.cost;

  const capturePhoto = useCallback(async () => {
    const res = await takeEvidencePhoto();
    if (!alive.current) return;
    if (res.ok) {
      setPhoto(res.base64);
      setPhotoMessage(null);
    } else if (res.reason !== 'cancelled') {
      setPhotoMessage(res.message);
    }
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    if (!valid || !product || !parsedPounds || parsedCost === null) {
      setSubmit({ status: 'error', message: 'Revisa los campos marcados.' });
      return false;
    }
    if (stockWarning && !confirmNegative) {
      setConfirmNegative(true);
      setSubmit({ status: 'error', message: `${stockWarning} Toca "Guardar" otra vez para confirmar.` });
      return false;
    }
    setSubmit({ status: 'saving' });
    const now = new Date();
    const movement: Movement = {
      id: newId(),
      kind,
      productId: product.id,
      coldRoom,
      pounds: parsedPounds,
      unitCostCents: parsedCost,
      note: note.trim().slice(0, 500),
      photoBase64: photo,
      recordedBy: session.username,
      businessDate: businessDateOf(now),
      createdAt: now.toISOString(),
    };
    try {
      await repo.addMovement(movement);
      if (!alive.current) return true;
      setSubmit({ status: 'saved', message: 'Guardado en el teléfono.' });
      return true;
    } catch {
      if (alive.current) setSubmit({ status: 'error', message: 'No se pudo guardar. Intenta de nuevo.' });
      return false;
    }
  }, [valid, product, parsedPounds, parsedCost, stockWarning, confirmNegative, kind, coldRoom, note, photo, session]);

  return {
    kind,
    productsState,
    products: data?.products ?? [],
    stock: data?.stock ?? [],
    fields: { productId, coldRoom, pounds, unitCost, note },
    set: {
      setColdRoom,
      setPounds: (v: string) => {
        setPounds(v);
        setConfirmNegative(false);
      },
      setUnitCost,
      setNote,
      selectProduct,
    },
    photo,
    photoMessage,
    capturePhoto,
    removePhoto: () => setPhoto(null),
    errors,
    stockWarning,
    totalCostCents: parsedPounds && parsedCost ? amountCents(parsedPounds, parsedCost) : null,
    canEditCost: kind === 'entrada' || session.role === 'dueno',
    submit,
    save,
  };
}
