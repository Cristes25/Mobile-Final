/**
 * Cálculos del cierre del día: lo que antes se sumaba a mano con el cuaderno.
 * Funciones puras → fáciles de probar (ver src/__tests__/calculations.test.ts).
 */
import { amountCents, roundLb, shiftDate } from './money';
import type {
  DailySummary,
  Movement,
  OrderLine,
  OrderSettings,
  OrderSuggestion,
  PaymentMethod,
  Product,
  ProductDaySummary,
  Reception,
  Sale,
  StockLine,
} from './types';

export function computeDailySummary(
  businessDate: string,
  products: Product[],
  movements: Movement[],
  sales: Sale[],
  receptions: Reception[] = [],
): DailySummary {
  const dayMovements = movements.filter((m) => m.businessDate === businessDate);
  const daySales = sales.filter((s) => s.businessDate === businessDate);
  const receptionByMovement = new Map(receptions.map((r) => [r.movementId, r]));

  const names = new Map(products.map((p) => [p.id, p.name]));
  const lines = new Map<string, ProductDaySummary>();
  const lineFor = (productId: string): ProductDaySummary => {
    let line = lines.get(productId);
    if (!line) {
      line = {
        productId,
        productName: names.get(productId) ?? 'Producto eliminado',
        unloadedLb: 0,
        receivedLb: 0,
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
  let transferShortLb = 0;
  let pendingReceptions = 0;
  for (const m of dayMovements) {
    const cost = amountCents(m.pounds, m.unitCostCents);
    if (m.kind === 'entrada') {
      receivedCostCents += cost;
    } else {
      const line = lineFor(m.productId);
      line.unloadedLb += m.pounds;
      unloadedCostCents += cost;
      const reception = receptionByMovement.get(m.id);
      if (reception) {
        line.receivedLb += reception.receivedLb;
        transferShortLb += m.pounds - reception.receivedLb;
      } else {
        pendingReceptions += 1;
      }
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
      const receivedLb = roundLb(l.receivedLb);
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
        receivedLb,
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
    receivedLb: roundLb(productLines.reduce((s, l) => s + l.receivedLb, 0)),
    transferShortLb: roundLb(transferShortLb),
    pendingReceptions,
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

/** Diferencia de recepción: descargado − recibido. Positivo = llegó menos al mostrador. */
export function receptionDifferenceLb(movement: Movement, receivedLb: number): number {
  return roundLb(movement.pounds - receivedLb);
}

export const DEFAULT_ORDER_SETTINGS: OrderSettings = { coverDays: 3, lookbackDays: 7 };

/**
 * Pedido sugerido a los mataderos, por corte:
 *   promedio diario vendido (últimos `lookbackDays` días completos, sin contar hoy)
 *   × `coverDays` − existencia en el cuarto frío, redondeado hacia arriba a libra entera.
 *
 * El promedio divide entre TODOS los días del periodo (un día sin ventas cuenta como 0),
 * para no inflar el pedido cuando hubo días cerrados.
 */
export function computeOrderSuggestion(
  today: string,
  products: Product[],
  movements: Movement[],
  sales: Sale[],
  settings: OrderSettings = DEFAULT_ORDER_SETTINGS,
): OrderSuggestion {
  const lookback = Math.max(1, Math.round(settings.lookbackDays));
  const cover = Math.max(0, settings.coverDays);
  const toDate = shiftDate(today, -1);
  const fromDate = shiftDate(today, -lookback);

  const soldByProduct = new Map<string, number>();
  const daysWithSales = new Set<string>();
  for (const s of sales) {
    if (s.businessDate < fromDate || s.businessDate > toDate) continue;
    soldByProduct.set(s.productId, (soldByProduct.get(s.productId) ?? 0) + s.pounds);
    daysWithSales.add(s.businessDate);
  }

  const stock = new Map(computeColdRoomStock(products, movements).map((l) => [l.productId, l.coldRoomLb]));

  const lines: OrderLine[] = products
    .filter((p) => p.active)
    .map((p) => {
      const avgDailyLb = roundLb((soldByProduct.get(p.id) ?? 0) / lookback);
      const coldRoomLb = stock.get(p.id) ?? 0;
      const needed = avgDailyLb * cover - Math.max(0, coldRoomLb);
      const suggestedLb = needed > 0 ? Math.ceil(needed - 1e-9) : 0;
      return {
        productId: p.id,
        productName: p.name,
        avgDailyLb,
        coldRoomLb,
        suggestedLb,
        estimatedCostCents: amountCents(suggestedLb, p.costPerLbCents),
      };
    })
    .sort((a, b) => b.suggestedLb - a.suggestedLb || a.productName.localeCompare(b.productName));

  return {
    settings: { coverDays: cover, lookbackDays: lookback },
    fromDate,
    toDate,
    daysWithData: daysWithSales.size,
    lines,
    totalLb: lines.reduce((s, l) => s + l.suggestedLb, 0),
    totalCostCents: lines.reduce((s, l) => s + l.estimatedCostCents, 0),
  };
}

/** Texto del pedido para enviarlo por WhatsApp al matadero (sin costos). */
export function formatOrderMessage(
  lines: { productName: string; pounds: number }[],
  deliveryNote: string,
): string {
  const items = lines.filter((l) => l.pounds > 0);
  if (items.length === 0) return '';
  const body = items.map((l) => `• ${l.productName}: ${l.pounds} lb`).join('\n');
  const total = items.reduce((s, l) => s + l.pounds, 0);
  return `Pedido de carne${deliveryNote ? ` (${deliveryNote})` : ''}:\n${body}\nTotal: ${total} lb`;
}
