/** Validación de cambios entrantes (mismo contrato que src/data/sync/validation.ts de la app). */

const isStr = (v, max = 500) => typeof v === 'string' && v.length <= max;
const isInt = (v) => Number.isInteger(v) && v >= 0 && v < 1e12;
const isPositive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 10_000;
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isIso = (v) => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
const isId = (v) => typeof v === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(v);

export function validateChange(c) {
  if (!c || typeof c !== 'object' || !c.data || typeof c.data !== 'object') return 'formato inválido';
  const d = c.data;
  switch (c.entity) {
    case 'product':
      return isId(c.id) &&
        d.id === c.id &&
        isStr(d.name, 80) &&
        d.name.trim().length > 0 &&
        ['res', 'cerdo', 'pollo', 'otro'].includes(d.species) &&
        isInt(d.costPerLbCents) &&
        isInt(d.pricePerLbCents) &&
        typeof d.active === 'boolean' &&
        isIso(d.updatedAt)
        ? null
        : 'producto inválido';
    case 'movement':
      return isId(c.id) &&
        d.id === c.id &&
        (d.kind === 'entrada' || d.kind === 'salida') &&
        isId(d.productId) &&
        isStr(d.coldRoom, 60) &&
        isPositive(d.pounds) &&
        isInt(d.unitCostCents) &&
        isStr(d.note, 500) &&
        isStr(d.recordedBy, 60) &&
        isDate(d.businessDate) &&
        isIso(d.createdAt) &&
        d.photoBase64 === undefined
        ? null
        : 'movimiento inválido';
    case 'sale':
      return isId(c.id) &&
        d.id === c.id &&
        isId(d.productId) &&
        isPositive(d.pounds) &&
        isInt(d.unitPriceCents) &&
        isInt(d.unitCostCents) &&
        ['efectivo', 'transferencia', 'credito'].includes(d.paymentMethod) &&
        isStr(d.recordedBy, 60) &&
        isDate(d.businessDate) &&
        isIso(d.createdAt)
        ? null
        : 'venta inválida';
    case 'closing':
      return isDate(c.id) &&
        d.businessDate === c.id &&
        Number.isInteger(d.cashCountedCents) &&
        isStr(d.notes, 1000) &&
        isStr(d.closedBy, 60) &&
        isIso(d.closedAt) &&
        d.summary &&
        typeof d.summary === 'object' &&
        JSON.stringify(d.summary).length < 100_000
        ? null
        : 'cierre inválido';
    case 'reception':
      return isId(c.id) &&
        d.id === c.id &&
        d.movementId === c.id &&
        isId(d.productId) &&
        typeof d.receivedLb === 'number' &&
        Number.isFinite(d.receivedLb) &&
        d.receivedLb >= 0 &&
        d.receivedLb <= 10_000 &&
        isStr(d.note, 500) &&
        isStr(d.recordedBy, 60) &&
        isDate(d.businessDate) &&
        isIso(d.createdAt)
        ? null
        : 'recepción inválida';
    default:
      return 'entidad desconocida';
  }
}

/** Qué entidades puede SUBIR cada rol (mínimo privilegio). */
export const WRITE_PERMISSIONS = {
  dueno: ['product', 'movement', 'sale', 'closing', 'reception'],
  bodega: ['movement'],
  caja: ['sale', 'reception'],
};

/**
 * Qué entidades puede BAJAR cada rol. Bodega y caja no ven cierres (ganancias).
 * Caja baja las salidas de bodega para confirmarlas; bodega ve qué confirmó caja.
 */
export const READ_PERMISSIONS = {
  dueno: ['product', 'movement', 'sale', 'closing', 'reception'],
  bodega: ['product', 'movement', 'reception'],
  caja: ['product', 'movement', 'sale', 'reception'],
};
