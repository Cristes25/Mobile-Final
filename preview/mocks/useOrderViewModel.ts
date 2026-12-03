import type * as Real from '../../src/viewmodels/useOrderViewModel';
import { order, previewLocked, products } from './fixtures';
import { noop, noopAsync, ok } from './state';

export const useOrderViewModel: typeof Real.useOrderViewModel = () => {
  const costBy = new Map(products.map((p) => [p.id, p.costPerLbCents]));
  const lines = order.lines.map((l) => {
    const adjusted = l.productId === 'lomo';
    const orderLb = adjusted ? 25 : l.suggestedLb;
    return {
      ...l,
      orderText: String(orderLb),
      orderLb,
      orderCostCents: orderLb * (costBy.get(l.productId) ?? 0),
      adjusted,
    };
  });
  return {
    locked: previewLocked,
    unlock: noopAsync,
    unlockError: null,
    state: ok({ suggestion: order, costByProduct: costBy }),
    reload: noopAsync,
    suggestion: order,
    lines,
    totalLb: lines.reduce((s, l) => s + l.orderLb, 0),
    totalCostCents: lines.reduce((s, l) => s + l.orderCostCents, 0),
    setLine: noop,
    resetLines: noop,
    coverDays: '3',
    setCoverDays: noop,
    saveCoverDays: noopAsync,
    deliveryNote: 'para el jueves en la mañana',
    setDeliveryNote: noop,
    share: noopAsync,
    message: null,
  };
};
