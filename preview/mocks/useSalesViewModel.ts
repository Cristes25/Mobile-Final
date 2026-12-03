import type * as Real from '../../src/viewmodels/useSalesViewModel';
import { productName, products, sales, saleTotal, TODAY } from './fixtures';
import { noop, noopAsync, ok } from './state';

export const useSalesViewModel: typeof Real.useSalesViewModel = () => {
  const rows = sales.map((s) => ({ ...s, productName: productName(s.productId), totalCents: saleTotal(s) }));
  return {
    state: ok({
      sales: rows,
      totalCents: rows.reduce((s, r) => s + r.totalCents, 0),
      cashCents: rows.filter((r) => r.paymentMethod === 'efectivo').reduce((s, r) => s + r.totalCents, 0),
      soldLb: rows.reduce((s, r) => s + r.pounds, 0),
    }),
    reload: noopAsync,
    today: TODAY,
  };
};

export const useSaleFormViewModel: typeof Real.useSaleFormViewModel = () => {
  const active = products.filter((p) => p.active);
  return {
    productsState: ok(active),
    products: active,
    fields: { productId: 'posta', pounds: '3.5', price: '125.00', method: 'efectivo' },
    set: { selectProduct: noop, setPounds: noop, setPrice: noop, setMethod: noop },
    errors: { product: null, pounds: null, price: null },
    totalCents: 43_750,
    submit: { status: 'editing' },
    save: async () => false,
    reset: noop,
  };
};
