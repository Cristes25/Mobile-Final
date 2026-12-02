import {
  cashDifferenceCents,
  computeColdRoomStock,
  computeDailySummary,
  computeOrderSuggestion,
  formatOrderMessage,
  validateUnload,
} from '../domain/calculations';
import type { Movement, Product, Sale } from '../domain/types';

const DAY = '2026-11-30';

const products: Product[] = [
  { id: 'posta', name: 'Posta de res', species: 'res', costPerLbCents: 9000, pricePerLbCents: 12000, active: true, updatedAt: '' },
  { id: 'chuleta', name: 'Chuleta de cerdo', species: 'cerdo', costPerLbCents: 7000, pricePerLbCents: 9500, active: true, updatedAt: '' },
];

const mv = (p: Partial<Movement>): Movement => ({
  id: Math.random().toString(),
  kind: 'salida',
  productId: 'posta',
  coldRoom: 'Cuarto frío 1',
  pounds: 1,
  unitCostCents: 9000,
  note: '',
  photoBase64: null,
  recordedBy: 'bodega',
  businessDate: DAY,
  createdAt: '',
  ...p,
});

const sale = (p: Partial<Sale>): Sale => ({
  id: Math.random().toString(),
  productId: 'posta',
  pounds: 1,
  unitPriceCents: 12000,
  unitCostCents: 9000,
  paymentMethod: 'efectivo',
  recordedBy: 'caja',
  businessDate: DAY,
  createdAt: '',
  ...p,
});

describe('computeDailySummary', () => {
  it('calcula venta, costo y ganancia como el cuaderno', () => {
    const movements = [
      mv({ kind: 'entrada', pounds: 100, unitCostCents: 9000 }),
      mv({ kind: 'salida', pounds: 30 }),
      mv({ kind: 'salida', productId: 'chuleta', pounds: 10, unitCostCents: 7000 }),
    ];
    const sales = [
      sale({ pounds: 25 }),
      sale({ productId: 'chuleta', pounds: 10, unitPriceCents: 9500, unitCostCents: 7000, paymentMethod: 'transferencia' }),
    ];
    const s = computeDailySummary(DAY, products, movements, sales);

    // Venta: 25 × 120 + 10 × 95 = 3000 + 950 = C$ 3,950
    expect(s.salesCents).toBe(395_000);
    // Costo: 25 × 90 + 10 × 70 = 2250 + 700 = C$ 2,950
    expect(s.costOfSalesCents).toBe(295_000);
    expect(s.profitCents).toBe(100_000);
    expect(s.marginPct).toBe(25.3);
    expect(s.receivedCostCents).toBe(900_000);
    expect(s.unloadedLb).toBe(40);
    expect(s.soldLb).toBe(35);
    // Sobrante: 5 lb de posta × C$ 90
    expect(s.leftoverLb).toBe(5);
    expect(s.leftoverCostCents).toBe(45_000);
    expect(s.salesByMethod).toEqual({ efectivo: 300_000, transferencia: 95_000, credito: 0 });
    expect(s.products[0].productName).toBe('Posta de res');
  });

  it('ignora otros días y maneja día vacío', () => {
    const s = computeDailySummary(DAY, products, [mv({ businessDate: '2026-11-29' })], [sale({ businessDate: '2026-11-29' })]);
    expect(s.salesCents).toBe(0);
    expect(s.marginPct).toBeNull();
    expect(s.products).toHaveLength(0);
  });

  it('evita errores de punto flotante en libras', () => {
    const s = computeDailySummary(DAY, products, [mv({ pounds: 0.1 }), mv({ pounds: 0.2 })], [sale({ pounds: 0.3 })]);
    expect(s.unloadedLb).toBe(0.3);
    expect(s.leftoverLb).toBe(0);
  });

  it('usa el nombre de respaldo si el producto ya no existe', () => {
    const s = computeDailySummary(DAY, [], [], [sale({ productId: 'borrado' })]);
    expect(s.products[0].productName).toBe('Producto eliminado');
  });
});

describe('caja y existencias', () => {
  it('diferencia de caja negativa cuando falta dinero', () => {
    const s = computeDailySummary(DAY, products, [], [sale({ pounds: 10 })]); // C$ 1,200 efectivo
    expect(cashDifferenceCents(s, 115_000)).toBe(-5_000);
  });

  it('existencia del cuarto frío = entradas − salidas', () => {
    const stock = computeColdRoomStock(products, [
      mv({ kind: 'entrada', pounds: 50 }),
      mv({ kind: 'salida', pounds: 20, businessDate: '2026-11-01' }),
    ]);
    expect(stock.find((x) => x.productId === 'posta')?.coldRoomLb).toBe(30);
    expect(validateUnload(stock, 'posta', 31)).toMatch(/30.00 lb/);
    expect(validateUnload(stock, 'posta', 30)).toBeNull();
  });
});

describe('recepción en caja', () => {
  it('suma lo recibido, el faltante bodega→caja y las salidas sin confirmar', () => {
    const s1 = mv({ id: 's1', pounds: 30 });
    const s2 = mv({ id: 's2', pounds: 10, productId: 'chuleta', unitCostCents: 7000 });
    const s3 = mv({ id: 's3', pounds: 5 });
    const receptions = [
      { id: 's1', movementId: 's1', productId: 'posta', receivedLb: 28.5, note: '', recordedBy: 'caja', businessDate: DAY, createdAt: '' },
      { id: 's2', movementId: 's2', productId: 'chuleta', receivedLb: 10, note: '', recordedBy: 'caja', businessDate: DAY, createdAt: '' },
    ];
    const s = computeDailySummary(DAY, products, [s1, s2, s3], [], receptions);
    expect(s.receivedLb).toBe(38.5);
    expect(s.transferShortLb).toBe(1.5);
    expect(s.pendingReceptions).toBe(1);
    expect(s.products.find((p) => p.productId === 'posta')?.receivedLb).toBe(28.5);
  });

  it('sin recepciones todo queda pendiente y el faltante es 0', () => {
    const s = computeDailySummary(DAY, products, [mv({ pounds: 3 }), mv({ kind: 'entrada', pounds: 50 })], []);
    expect(s.pendingReceptions).toBe(1);
    expect(s.transferShortLb).toBe(0);
  });
});

describe('pedido sugerido', () => {
  const TODAY = '2026-12-08';
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];

  it('promedio de 7 días × días de cobertura − existencia, redondeado hacia arriba', () => {
    // Posta: 10 lb/día durante 7 días; existencia 12 lb; cubrir 3 días → 30 − 12 = 18 lb
    const sales = days.map((d) => sale({ businessDate: d, pounds: 10 }));
    // Chuleta: 2.5 lb/día solo 2 días → 5 lb / 7 = 0.71 lb/día → 0.71 × 3 = 2.13 → 3 lb
    sales.push(sale({ productId: 'chuleta', businessDate: '2026-12-06', pounds: 2.5 }));
    sales.push(sale({ productId: 'chuleta', businessDate: '2026-12-07', pounds: 2.5 }));
    // Las ventas de hoy no cuentan (el día está incompleto)
    sales.push(sale({ businessDate: TODAY, pounds: 100 }));
    const movements = [mv({ kind: 'entrada', pounds: 12, businessDate: '2026-12-01' })];

    const o = computeOrderSuggestion(TODAY, products, movements, sales, { coverDays: 3, lookbackDays: 7 });
    expect(o.fromDate).toBe('2026-12-01');
    expect(o.toDate).toBe('2026-12-07');
    expect(o.daysWithData).toBe(7);
    const posta = o.lines.find((l) => l.productId === 'posta')!;
    expect(posta.avgDailyLb).toBe(10);
    expect(posta.suggestedLb).toBe(18);
    expect(posta.estimatedCostCents).toBe(18 * 9000);
    expect(o.lines.find((l) => l.productId === 'chuleta')!.suggestedLb).toBe(3);
    expect(o.totalLb).toBe(21);
  });

  it('no sugiere pedir si hay suficiente en el cuarto frío, ni cortes inactivos', () => {
    const inactive = { ...products[1], active: false };
    const o = computeOrderSuggestion(
      TODAY,
      [products[0], inactive],
      [mv({ kind: 'entrada', pounds: 500, businessDate: '2026-12-01' })],
      days.map((d) => sale({ businessDate: d, pounds: 10 })),
    );
    expect(o.lines).toHaveLength(1);
    expect(o.lines[0].suggestedLb).toBe(0);
  });

  it('arma el mensaje para WhatsApp sin costos y sin cortes en 0', () => {
    const msg = formatOrderMessage(
      [
        { productName: 'Posta de res', pounds: 18 },
        { productName: 'Chuleta de cerdo', pounds: 0 },
      ],
      'entrega el jueves',
    );
    expect(msg).toBe('Pedido de carne (entrega el jueves):\n• Posta de res: 18 lb\nTotal: 18 lb');
    expect(msg).not.toMatch(/C\$/);
    expect(formatOrderMessage([], '')).toBe('');
  });
});
