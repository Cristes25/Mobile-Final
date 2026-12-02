/**
 * Modelo de dominio de la carnicería.
 *
 * Dinero: SIEMPRE en centavos de córdoba (enteros) para evitar errores de
 * punto flotante. Peso: libras (lb), con decimales (ej. 2.5 lb).
 */

export type Species = 'res' | 'cerdo' | 'pollo' | 'otro';

export type Role = 'dueno' | 'bodega' | 'caja';

export interface Product {
  id: string;
  name: string;
  species: Species;
  /** Costo de compra por libra, en centavos. */
  costPerLbCents: number;
  /** Precio de venta por libra, en centavos. */
  pricePerLbCents: number;
  active: boolean;
  updatedAt: string; // ISO
}

/**
 * entrada = carne que entra al cuarto frío (compra al proveedor / matadero)
 * salida  = carne que bodega descarga del cuarto frío hacia el mostrador
 *           (lo que hoy se anota en el cuaderno de bodega)
 */
export type MovementKind = 'entrada' | 'salida';

export interface Movement {
  id: string;
  kind: MovementKind;
  productId: string;
  coldRoom: string;
  pounds: number;
  /** Costo por libra al momento del movimiento (snapshot), en centavos. */
  unitCostCents: number;
  note: string;
  /** Foto JPEG en base64 (hoja del cuaderno o factura). Solo local, no se sincroniza. */
  photoBase64: string | null;
  recordedBy: string;
  businessDate: string; // YYYY-MM-DD, hora de Nicaragua
  createdAt: string; // ISO
}

/**
 * Recepción: caja confirma cuántas libras de una salida de bodega llegaron
 * realmente al mostrador. Una por salida (id = id de la salida).
 */
export interface Reception {
  id: string;
  movementId: string;
  productId: string;
  /** Libras que caja recibió (puede ser 0 si no llegó nada). */
  receivedLb: number;
  note: string;
  recordedBy: string;
  /** Mismo día de negocio que la salida que confirma. */
  businessDate: string;
  createdAt: string;
}

export type PaymentMethod = 'efectivo' | 'transferencia' | 'credito';

export interface Sale {
  id: string;
  productId: string;
  pounds: number;
  /** Precio por libra cobrado (snapshot), en centavos. */
  unitPriceCents: number;
  /** Costo por libra al momento de la venta (snapshot), en centavos. */
  unitCostCents: number;
  paymentMethod: PaymentMethod;
  recordedBy: string;
  businessDate: string;
  createdAt: string;
}

export interface DailyClosing {
  businessDate: string;
  cashCountedCents: number;
  notes: string;
  closedBy: string;
  closedAt: string;
  /** Resumen congelado al momento del cierre. */
  summary: DailySummary;
}

export interface ProductDaySummary {
  productId: string;
  productName: string;
  /** Libras descargadas del cuarto frío ese día. */
  unloadedLb: number;
  /** Libras que caja confirmó haber recibido. */
  receivedLb: number;
  /** Libras vendidas ese día. */
  soldLb: number;
  /** unloadedLb - soldLb: lo que quedó en mostrador o se perdió (merma). */
  differenceLb: number;
  salesCents: number;
  costOfSalesCents: number;
  profitCents: number;
}

export interface DailySummary {
  businessDate: string;
  products: ProductDaySummary[];
  receivedCostCents: number; // costo de lo que entró al cuarto frío
  unloadedLb: number;
  unloadedCostCents: number;
  soldLb: number;
  salesCents: number;
  costOfSalesCents: number;
  profitCents: number;
  /** Margen bruto en porcentaje (0-100), null si no hubo ventas. */
  marginPct: number | null;
  salesByMethod: Record<PaymentMethod, number>;
  /** Libras descargadas que no se vendieron (solo diferencias positivas). */
  leftoverLb: number;
  leftoverCostCents: number;
  saleCount: number;
  movementCount: number;
  /** Libras que caja confirmó haber recibido. */
  receivedLb: number;
  /** Faltante entre bodega y caja: descargado − recibido (solo salidas confirmadas). */
  transferShortLb: number;
  /** Salidas de bodega que caja todavía no confirma. */
  pendingReceptions: number;
}

/** Configuración del pedido a los mataderos (la define el dueño). */
export interface OrderSettings {
  /** Cuántos días debe durar el pedido (hasta la próxima entrega). */
  coverDays: number;
  /** Días de historial para calcular el promedio de venta. */
  lookbackDays: number;
}

export interface OrderLine {
  productId: string;
  productName: string;
  /** Promedio de libras vendidas por día en el periodo. */
  avgDailyLb: number;
  coldRoomLb: number;
  /** Libras sugeridas a pedir (redondeadas hacia arriba a libra entera). */
  suggestedLb: number;
  estimatedCostCents: number;
}

export interface OrderSuggestion {
  settings: OrderSettings;
  fromDate: string;
  toDate: string;
  daysWithData: number;
  lines: OrderLine[];
  totalLb: number;
  totalCostCents: number;
}

export interface StockLine {
  productId: string;
  productName: string;
  coldRoomLb: number;
}

export interface Session {
  username: string;
  role: Role;
  /** true = sin servidor, los datos se quedan en este teléfono. */
  localOnly: boolean;
}
