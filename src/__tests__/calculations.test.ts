import { cashDifferenceCents, computeColdRoomStock, computeDailySummary, validateUnload } from '../domain/calculations';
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
