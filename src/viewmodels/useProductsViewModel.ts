import { useCallback, useEffect, useRef, useState } from 'react';

import { parseCordobasToCents } from '../domain/money';
import type { Product, Species } from '../domain/types';
import * as repo from '../data/repositories/localRepository';
import { newId } from './ids';
import type { SubmitState } from './screenState';
import { useLocalQuery } from './useLocalQuery';

/** Cortes típicos para empezar rápido. Los precios los pone el dueño. */
const STARTER_PRODUCTS: { name: string; species: Species }[] = [
  { name: 'Posta de res', species: 'res' },
  { name: 'Lomo de res', species: 'res' },
  { name: 'Costilla de res', species: 'res' },
  { name: 'Carne molida', species: 'res' },
  { name: 'Hueso de res', species: 'res' },
  { name: 'Posta de cerdo', species: 'cerdo' },
  { name: 'Chuleta de cerdo', species: 'cerdo' },
  { name: 'Costilla de cerdo', species: 'cerdo' },
  { name: 'Pollo entero', species: 'pollo' },
  { name: 'Pechuga de pollo', species: 'pollo' },
];

export function useProductsViewModel() {
  const { state, reload } = useLocalQuery(() => repo.listProducts(), []);
  const [seeding, setSeeding] = useState(false);

  const loadStarterProducts = useCallback(async () => {
    setSeeding(true);
    try {
      const now = new Date().toISOString();
      for (const p of STARTER_PRODUCTS) {
        await repo.saveProduct({
          id: newId(),
          name: p.name,
          species: p.species,
          costPerLbCents: 0,
          pricePerLbCents: 0,
          active: true,
          updatedAt: now,
        });
      }
    } finally {
      setSeeding(false);
    }
  }, []);

  return { state, reload, seeding, loadStarterProducts };
}

export function useProductFormViewModel(productId: string | null) {
  const { state } = useLocalQuery(async () => {
    if (!productId) return null;
    return (await repo.listProducts()).find((p) => p.id === productId) ?? null;
  }, [productId]);

  const [name, setName] = useState('');
  const [species, setSpecies] = useState<Species>('res');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [active, setActive] = useState(true);
  const [submit, setSubmit] = useState<SubmitState>({ status: 'editing' });
  const loadedFor = useRef<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const existing = state.status === 'success' || state.status === 'offline' ? state.data : null;
  useEffect(() => {
    if (existing && loadedFor.current !== existing.id) {
      loadedFor.current = existing.id;
      setName(existing.name);
      setSpecies(existing.species);
      setCost((existing.costPerLbCents / 100).toFixed(2));
      setPrice((existing.pricePerLbCents / 100).toFixed(2));
      setActive(existing.active);
    }
  }, [existing]);

  const parsedCost = parseCordobasToCents(cost);
  const parsedPrice = parseCordobasToCents(price);
  const errors = {
    name: name.trim().length >= 2 ? null : 'Escribe el nombre del corte.',
    cost: parsedCost !== null && parsedCost > 0 ? null : 'Costo por libra inválido.',
    price: parsedPrice !== null && parsedPrice > 0 ? null : 'Precio por libra inválido.',
    margin:
      parsedCost !== null && parsedPrice !== null && parsedPrice < parsedCost
        ? 'Ojo: el precio es menor que el costo (pérdida).'
        : null,
  };

  const save = useCallback(async (): Promise<boolean> => {
    if (errors.name || errors.cost || errors.price || parsedCost === null || parsedPrice === null) {
      setSubmit({ status: 'error', message: 'Revisa los campos marcados.' });
      return false;
    }
    setSubmit({ status: 'saving' });
    const product: Product = {
      id: existing?.id ?? productId ?? newId(),
      name: name.trim().slice(0, 80),
      species,
      costPerLbCents: parsedCost,
      pricePerLbCents: parsedPrice,
      active,
      updatedAt: new Date().toISOString(),
    };
    try {
      await repo.saveProduct(product);
      if (alive.current) setSubmit({ status: 'saved', message: 'Producto guardado.' });
      return true;
    } catch {
      if (alive.current) setSubmit({ status: 'error', message: 'No se pudo guardar el producto.' });
      return false;
    }
  }, [errors.name, errors.cost, errors.price, parsedCost, parsedPrice, existing, productId, name, species, active]);

  return {
    state,
    isNew: productId === null,
    fields: { name, species, cost, price, active },
    set: { setName, setSpecies, setCost, setPrice, setActive },
    errors,
    submit,
    save,
  };
}
