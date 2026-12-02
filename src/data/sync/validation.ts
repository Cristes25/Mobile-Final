/**
 * Validación defensiva de cambios que llegan del servidor antes de escribirlos
 * en la base local. Un payload malformado se descarta, no rompe la app.
 */
import type { SyncChange } from '../repositories/syncTypes';

const isStr = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isDate = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function isValidChange(raw: unknown): raw is SyncChange {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as { entity?: unknown; id?: unknown; data?: Record<string, unknown> };
  if (!isStr(c.id) || !c.data || typeof c.data !== 'object') return false;
  const d = c.data;
  switch (c.entity) {
    case 'product':
      return (
        d.id === c.id &&
        isStr(d.name) &&
        ['res', 'cerdo', 'pollo', 'otro'].includes(d.species as string) &&
        isInt(d.costPerLbCents) &&
        isInt(d.pricePerLbCents) &&
        typeof d.active === 'boolean' &&
        isStr(d.updatedAt)
      );
    case 'movement':
      return (
        d.id === c.id &&
        (d.kind === 'entrada' || d.kind === 'salida') &&
        isStr(d.productId) &&
        isStr(d.coldRoom) &&
        isPositive(d.pounds) &&
        isInt(d.unitCostCents) &&
        isStr(d.note) &&
        isStr(d.recordedBy) &&
        isDate(d.businessDate) &&
        isStr(d.createdAt)
      );
    case 'sale':
      return (
        d.id === c.id &&
        isStr(d.productId) &&
        isPositive(d.pounds) &&
        isInt(d.unitPriceCents) &&
        isInt(d.unitCostCents) &&
        ['efectivo', 'transferencia', 'credito'].includes(d.paymentMethod as string) &&
        isStr(d.recordedBy) &&
        isDate(d.businessDate) &&
        isStr(d.createdAt)
      );
    case 'closing':
      return (
        d.businessDate === c.id &&
        isDate(d.businessDate) &&
        isInt(d.cashCountedCents) &&
        isStr(d.notes) &&
        isStr(d.closedBy) &&
        isStr(d.closedAt) &&
        !!d.summary &&
        typeof d.summary === 'object'
      );
    case 'reception':
      return (
        d.id === c.id &&
        d.movementId === c.id &&
        isStr(d.productId) &&
        typeof d.receivedLb === 'number' &&
        Number.isFinite(d.receivedLb) &&
        d.receivedLb >= 0 &&
        isStr(d.note) &&
        isStr(d.recordedBy) &&
        isDate(d.businessDate) &&
        isStr(d.createdAt)
      );
    default:
      return false;
  }
}
