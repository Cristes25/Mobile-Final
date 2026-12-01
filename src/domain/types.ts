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
