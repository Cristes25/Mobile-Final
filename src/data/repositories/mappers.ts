import type { DailyClosing, Movement, PaymentMethod, Product, Sale, Species } from '../../domain/types';

export interface ProductRow {
  id: string;
  name: string;
  species: string;
  cost_per_lb_cents: number;
  price_per_lb_cents: number;
  active: number;
  updated_at: string;
}

export interface MovementRow {
  id: string;
  kind: string;
  product_id: string;
  cold_room: string;
  pounds: number;
  unit_cost_cents: number;
  note: string;
  photo_base64: string | null;
  recorded_by: string;
  business_date: string;
  created_at: string;
}

export interface SaleRow {
  id: string;
  product_id: string;
  pounds: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  payment_method: string;
  recorded_by: string;
  business_date: string;
  created_at: string;
}

export interface ClosingRow {
  business_date: string;
  cash_counted_cents: number;
  notes: string;
  closed_by: string;
  closed_at: string;
  summary_json: string;
}

export const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  species: r.species as Species,
  costPerLbCents: r.cost_per_lb_cents,
  pricePerLbCents: r.price_per_lb_cents,
  active: r.active === 1,
  updatedAt: r.updated_at,
});

export const toMovement = (r: MovementRow): Movement => ({
  id: r.id,
  kind: r.kind === 'entrada' ? 'entrada' : 'salida',
  productId: r.product_id,
  coldRoom: r.cold_room,
  pounds: r.pounds,
  unitCostCents: r.unit_cost_cents,
  note: r.note,
  photoBase64: r.photo_base64,
  recordedBy: r.recorded_by,
  businessDate: r.business_date,
  createdAt: r.created_at,
});

export const toSale = (r: SaleRow): Sale => ({
  id: r.id,
  productId: r.product_id,
  pounds: r.pounds,
  unitPriceCents: r.unit_price_cents,
  unitCostCents: r.unit_cost_cents,
  paymentMethod: r.payment_method as PaymentMethod,
  recordedBy: r.recorded_by,
  businessDate: r.business_date,
  createdAt: r.created_at,
});

export const toClosing = (r: ClosingRow): DailyClosing => ({
  businessDate: r.business_date,
  cashCountedCents: r.cash_counted_cents,
  notes: r.notes,
  closedBy: r.closed_by,
  closedAt: r.closed_at,
  summary: JSON.parse(r.summary_json),
});
