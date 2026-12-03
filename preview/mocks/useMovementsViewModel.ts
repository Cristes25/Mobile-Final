import { computeColdRoomStock } from '../../src/domain/calculations';
import type * as Real from '../../src/viewmodels/useMovementsViewModel';
import { movements, productName, products, receptions, TODAY } from './fixtures';
import { noop, noopAsync, ok } from './state';

export const COLD_ROOMS = ['Cuarto frío 1', 'Cuarto frío 2'] as const;

export const useMovementsViewModel: typeof Real.useMovementsViewModel = () => {
  const todays = movements.filter((m) => m.businessDate === TODAY);
  return {
    state: ok({
      movements: todays.map((m) => ({
        ...m,
        productName: productName(m.productId),
        reception: receptions.find((r) => r.movementId === m.id) ?? null,
      })),
      stock: computeColdRoomStock(products, movements),
      unloadedLb: todays.filter((m) => m.kind === 'salida').reduce((s, m) => s + m.pounds, 0),
      receivedLb: todays.filter((m) => m.kind === 'entrada').reduce((s, m) => s + m.pounds, 0),
    }),
    reload: noopAsync,
    today: TODAY,
  };
};

export const useMovementDetailViewModel: typeof Real.useMovementDetailViewModel = (id) => {
  const movement = movements.find((m) => m.id === id) ?? movements[0] ?? null;
  return {
    state: ok({ movement, product: products.find((p) => p.id === movement?.productId) ?? null }),
    reload: noopAsync,
  };
};

export const useMovementFormViewModel: typeof Real.useMovementFormViewModel = (kind) => {
  const active = products.filter((p) => p.active);
  return {
    kind,
    productsState: ok({ products: active, stock: computeColdRoomStock(products, movements) }),
    products: active,
    stock: computeColdRoomStock(products, movements),
    fields: { productId: 'posta', coldRoom: COLD_ROOMS[0], pounds: '35', unitCost: '92.00', note: '' },
    set: { setColdRoom: noop, setPounds: noop, setUnitCost: noop, setNote: noop, selectProduct: noop },
    photo: null,
    photoMessage: null,
    capturePhoto: noopAsync,
    removePhoto: noop,
    errors: { product: null, pounds: null, cost: null },
    stockWarning: null,
    totalCostCents: 322_000,
    canEditCost: kind === 'entrada',
    submit: { status: 'editing' },
    save: async () => false,
  };
};
