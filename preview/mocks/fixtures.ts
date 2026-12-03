/**
 * Datos de ejemplo SOLO para la vista previa de diseño (PREVIEW=1).
 * Se pasan por los cálculos reales del dominio para que las cifras cuadren.
 */
import { computeColdRoomStock, computeDailySummary, computeOrderSuggestion } from '../../src/domain/calculations';
import { amountCents, shiftDate } from '../../src/domain/money';
import type { Movement, Product, Reception, Role, Sale } from '../../src/domain/types';

export const TODAY = '2026-12-03';

const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
export const previewRole = (params.get('role') as Role | null) ?? 'dueno';
export const previewSignedOut = params.get('login') === '1';
export const previewLocked = params.get('locked') === '1';
export const previewOffline = params.get('offline') === '1';
export const previewEmpty = params.get('empty') === '1';

const p = (id: string, name: string, species: Product['species'], cost: number, price: number): Product => ({
  id,
  name,
  species,
  costPerLbCents: cost * 100,
  pricePerLbCents: price * 100,
  active: true,
  updatedAt: '2026-11-20T12:00:00Z',
});

export const products: Product[] = previewEmpty
  ? []
  : [
      p('posta', 'Posta de res', 'res', 92, 125),
      p('lomo', 'Lomo de res', 'res', 145, 190),
      p('costilla', 'Costilla de res', 'res', 68, 95),
      p('molida', 'Carne molida', 'res', 80, 110),
      p('chuleta', 'Chuleta de cerdo', 'cerdo', 72, 98),
      p('pechuga', 'Pechuga de pollo', 'pollo', 58, 82),
      { ...p('hueso', 'Hueso de res', 'res', 0, 0) },
    ];

let seq = 0;
const at = (date: string, hh: number, mm: number) => `${date}T${String(hh + 6).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`;

const mv = (kind: Movement['kind'], productId: string, pounds: number, date: string, hh: number, mm: number, note = ''): Movement => {
  const prod = products.find((x) => x.id === productId);
  return {
    id: `m${++seq}`,
    kind,
    productId,
    coldRoom: seq % 3 === 0 ? 'Cuarto frío 2' : 'Cuarto frío 1',
    pounds,
    unitCostCents: prod?.costPerLbCents ?? 0,
    note,
    photoBase64: null,
    recordedBy: kind === 'salida' ? 'Bodega · Ernesto' : 'Bodega · Ernesto',
    businessDate: date,
    createdAt: at(date, hh, mm),
  };
};

// Historial: entradas grandes al inicio de la semana.
const history: Movement[] = previewEmpty
  ? []
  : [
      mv('entrada', 'posta', 70, '2026-11-26', 6, 10, 'Matadero San Martín · fact. 4471'),
      mv('entrada', 'lomo', 30, '2026-11-26', 6, 15),
      mv('entrada', 'costilla', 25, '2026-11-26', 6, 20),
      mv('entrada', 'molida', 40, '2026-11-26', 6, 25),
      mv('entrada', 'chuleta', 45, '2026-11-27', 6, 5),
      mv('entrada', 'pechuga', 50, '2026-11-27', 6, 12),
    ];

const today: Movement[] = previewEmpty
  ? []
  : [
      mv('salida', 'posta', 35, TODAY, 7, 5),
      mv('salida', 'molida', 18, TODAY, 7, 12),
      mv('salida', 'chuleta', 22.5, TODAY, 7, 30),
      mv('salida', 'pechuga', 25, TODAY, 8, 2),
      mv('salida', 'lomo', 12, TODAY, 10, 40),
      mv('entrada', 'costilla', 60, TODAY, 9, 15, 'Matadero San Martín · fact. 4502'),
    ];

export const movements: Movement[] = [...today, ...history];

export const receptions: Reception[] = previewEmpty
  ? []
  : today
      .filter((m) => m.kind === 'salida')
      .slice(0, 4)
      .map((m, i) => ({
        id: m.id,
        movementId: m.id,
        productId: m.productId,
        receivedLb: i === 1 ? 17.25 : m.pounds,
        note: i === 1 ? 'Venía con hueso, se pesó en la balanza de caja' : '',
        recordedBy: 'Caja · Martha',
        businessDate: TODAY,
        createdAt: m.createdAt,
      }));

let saleSeq = 0;
const sale = (productId: string, pounds: number, method: Sale['paymentMethod'], date: string, hh: number, mm: number): Sale => {
  const prod = products.find((x) => x.id === productId)!;
  return {
    id: `s${++saleSeq}`,
    productId,
    pounds,
    unitPriceCents: prod.pricePerLbCents,
    unitCostCents: prod.costPerLbCents,
    paymentMethod: method,
    recordedBy: 'Caja · Martha',
    businessDate: date,
    createdAt: at(date, hh, mm),
  };
};

const todaySales: Sale[] = previewEmpty
  ? []
  : [
      sale('posta', 3.5, 'efectivo', TODAY, 11, 42),
      sale('chuleta', 2, 'transferencia', TODAY, 11, 20),
      sale('molida', 5, 'efectivo', TODAY, 10, 58),
      sale('posta', 8, 'efectivo', TODAY, 10, 31),
      sale('pechuga', 6.5, 'credito', TODAY, 10, 5),
      sale('lomo', 2.25, 'transferencia', TODAY, 9, 47),
      sale('posta', 4, 'efectivo', TODAY, 9, 12),
      sale('chuleta', 3, 'efectivo', TODAY, 8, 40),
      sale('molida', 4.5, 'efectivo', TODAY, 8, 15),
      sale('pechuga', 5, 'efectivo', TODAY, 7, 55),
    ];

// Una semana de ventas para el pedido sugerido.
const weekSales: Sale[] = previewEmpty
  ? []
  : Array.from({ length: 7 }, (_, d) => shiftDate(TODAY, -(d + 1))).flatMap((date, d) => [
      sale('posta', 24 + (d % 3) * 3, 'efectivo', date, 10, 0),
      sale('lomo', 6 + (d % 2), 'transferencia', date, 11, 0),
      sale('costilla', 11, 'efectivo', date, 12, 0),
      sale('molida', 14 + (d % 2) * 2, 'efectivo', date, 13, 0),
      sale('chuleta', 12, 'efectivo', date, 14, 0),
      sale('pechuga', 16 + (d % 3), 'credito', date, 15, 0),
    ]);

export const sales: Sale[] = todaySales;

export const summary = computeDailySummary(TODAY, products, movements, todaySales, receptions);
export const stock = computeColdRoomStock(products, movements);
export const order = computeOrderSuggestion(TODAY, products, movements, weekSales, { coverDays: 3, lookbackDays: 7 });

export const productName = (id: string) => products.find((x) => x.id === id)?.name ?? '—';
export const saleTotal = (s: Sale) => amountCents(s.pounds, s.unitPriceCents);
