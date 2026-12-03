import type * as Real from '../../src/viewmodels/useProductsViewModel';
import { products } from './fixtures';
import { noop, noopAsync, ok } from './state';

export const useProductsViewModel: typeof Real.useProductsViewModel = () => ({
  state: ok(products),
  reload: noopAsync,
  seeding: false,
  loadStarterProducts: noopAsync,
});

export const useProductFormViewModel: typeof Real.useProductFormViewModel = () => ({
  state: ok(products[0]),
  isNew: false,
  fields: { name: 'Posta de res', species: 'res', cost: '92.00', price: '125.00', active: true },
  set: { setName: noop, setSpecies: noop, setCost: noop, setPrice: noop, setActive: noop },
  errors: { name: null, cost: null, price: null, margin: null },
  submit: { status: 'editing' },
  save: async () => false,
});
