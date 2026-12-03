import { receptionDifferenceLb } from '../../src/domain/calculations';
import type * as Real from '../../src/viewmodels/useReceptionsViewModel';
import { movements, productName, receptions, TODAY } from './fixtures';
import { noop, ok } from './state';

export const useReceptionsViewModel: typeof Real.useReceptionsViewModel = () => {
  const lines = movements
    .filter((m) => m.businessDate === TODAY && m.kind === 'salida')
    .map((m) => {
      const reception = receptions.find((r) => r.movementId === m.id) ?? null;
      return {
        movement: m,
        productName: productName(m.productId),
        reception,
        differenceLb: reception ? receptionDifferenceLb(m, reception.receivedLb) : null,
      };
    });
  return {
    state: ok({
      pending: lines.filter((l) => !l.reception),
      confirmed: lines.filter((l) => l.reception),
      shortLb: lines.reduce((s, l) => s + Math.max(0, l.differenceLb ?? 0), 0),
    }),
    reload: async () => undefined,
    today: TODAY,
  };
};

export const useReceptionFormViewModel: typeof Real.useReceptionFormViewModel = (movementId) => {
  const found = movements.find((m) => m.id === movementId) ?? movements.find((m) => m.kind === 'salida')!;
  const movement = { ...found, photoBase64: null };
  return {
    state: ok({ movement, product: null, already: null }),
    movement,
    productName: productName(movement.productId),
    already: null,
    received: '11.5',
    setReceived: noop,
    note: '',
    setNote: noop,
    differenceLb: receptionDifferenceLb(movement, 11.5),
    invalid: false,
    submit: { status: 'editing' },
    save: async () => false,
  };
};
