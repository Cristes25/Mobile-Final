/**
 * Cálculos del cierre del día: lo que antes se sumaba a mano con el cuaderno.
 * Funciones puras → fáciles de probar (ver src/__tests__/calculations.test.ts).
 */
import { amountCents, roundLb } from './money';
import type {
  DailySummary,
  Movement,
  PaymentMethod,
  Product,
  ProductDaySummary,
  Sale,
  StockLine,
} from './types';

export function computeDailySummary(
  businessDate: string,
  products: Product[],
  movements: Movement[],
  sales: Sale[],
): DailySummary {
  const dayMovements = movements.filter((m) => m.businessDate === businessDate);
  const daySales = sales.filter((s) => s.businessDate === businessDate);

  const names = new Map(products.map((p) => [p.id, p.name]));
  const lines = new Map<string, ProductDaySummary>();
  const lineFor = (productId: string): ProductDaySummary => {
    let line = lines.get(productId);
    if (!line) {
      line = {
        productId,
        productName: names.get(productId) ?? 'Producto eliminado',
        unloadedLb: 0,
        soldLb: 0,
        differenceLb: 0,
        salesCents: 0,
        costOfSalesCents: 0,
        profitCents: 0,
      };
      lines.set(productId, line);
    }
    return line;
  };

  let receivedCostCents = 0;
  let unloadedCostCents = 0;
  for (const m of dayMovements) {
    const cost = amountCents(m.pounds, m.unitCostCents);
    if (m.kind === 'entrada') {
      receivedCostCents += cost;
    } else {
      lineFor(m.productId).unloadedLb += m.pounds;
      unloadedCostCents += cost;
    }
  }

  const salesByMethod: Record<PaymentMethod, number> = { efectivo: 0, transferencia: 0, credito: 0 };
  for (const s of daySales) {
    const line = lineFor(s.productId);
    const sale = amountCents(s.pounds, s.unitPriceCents);
    const cost = amountCents(s.pounds, s.unitCostCents);
    line.soldLb += s.pounds;
    line.salesCents += sale;
    line.costOfSalesCents += cost;
    salesByMethod[s.paymentMethod] += sale;
  }

  // Costo promedio por libra descargada de cada producto, para valorar el sobrante.
  const unloadCostPerLb = new Map<string, number>();
  for (const m of dayMovements) {
    if (m.kind !== 'salida') continue;
    const acc = unloadCostPerLb.get(m.productId) ?? 0;
    unloadCostPerLb.set(m.productId, acc + amountCents(m.pounds, m.unitCostCents));
  }

  let leftoverLb = 0;
  let leftoverCostCents = 0;
  const productLines = [...lines.values()]
    .map((l) => {
      const unloadedLb = roundLb(l.unloadedLb);
      const soldLb = roundLb(l.soldLb);
      const differenceLb = roundLb(unloadedLb - soldLb);
      if (differenceLb > 0 && unloadedLb > 0) {
        leftoverLb += differenceLb;
        const avgCostPerLb = (unloadCostPerLb.get(l.productId) ?? 0) / unloadedLb;
        leftoverCostCents += Math.round(differenceLb * avgCostPerLb);
      }
      return {
        ...l,
        unloadedLb,
        soldLb,
        differenceLb,
        profitCents: l.salesCents - l.costOfSalesCents,
      };
    })
    .sort((a, b) => b.salesCents - a.salesCents || a.productName.localeCompare(b.productName));

  const salesCents = productLines.reduce((s, l) => s + l.salesCents, 0);
  const costOfSalesCents = productLines.reduce((s, l) => s + l.costOfSalesCents, 0);
  const profitCents = salesCents - costOfSalesCents;

  return {
    businessDate,
    products: productLines,
    receivedCostCents,
    unloadedLb: roundLb(productLines.reduce((s, l) => s + l.unloadedLb, 0)),
    unloadedCostCents,
    soldLb: roundLb(productLines.reduce((s, l) => s + l.soldLb, 0)),
    salesCents,
    costOfSalesCents,
    profitCents,
    marginPct: salesCents > 0 ? Math.round((profitCents / salesCents) * 1000) / 10 : null,
    salesByMethod,
    leftoverLb: roundLb(leftoverLb),
    leftoverCostCents,
    saleCount: daySales.length,
    movementCount: dayMovements.length,
  };
}

/** Diferencia de caja: efectivo contado − ventas en efectivo. Negativo = falta dinero. */
export function cashDifferenceCents(summary: DailySummary, cashCountedCents: number): number {
  return cashCountedCents - summary.salesByMethod.efectivo;
}

/** Existencia en cuarto frío = entradas − salidas (histórico completo). */
export function computeColdRoomStock(products: Product[], movements: Movement[]): StockLine[] {
  const totals = new Map<string, number>();
  for (const m of movements) {
    const sign = m.kind === 'entrada' ? 1 : -1;
    totals.set(m.productId, (totals.get(m.productId) ?? 0) + sign * m.pounds);
  }
  return products
    .filter((p) => p.active || (totals.get(p.id) ?? 0) !== 0)
    .map((p) => ({ productId: p.id, productName: p.name, coldRoomLb: roundLb(totals.get(p.id) ?? 0) }))
    .sort((a, b) => a.productName.localeCompare(b.productName));
}

/** Valida que una salida no deje el cuarto frío en negativo. */
export function validateUnload(stock: StockLine[], productId: string, pounds: number): string | null {
  const line = stock.find((s) => s.productId === productId);
  const available = line?.coldRoomLb ?? 0;
  if (pounds > available + 0.001) {
    return `Solo hay ${available.toFixed(2)} lb en el cuarto frío.`;
  }
  return null;
}
