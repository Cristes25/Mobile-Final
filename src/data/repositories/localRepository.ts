/**
 * Repositorio local (fuente de verdad del teléfono).
 *
 * Toda escritura:
 *   1) cifra la entidad (AES-256-GCM, contexto = "<tabla>:<id>")
 *   2) guarda la fila y 3) encola el cambio (también cifrado) en sync_outbox
 * dentro de UNA transacción exclusiva → nunca se pierde un cambio sin subir.
 *
 * Toda lectura descifra; si un registro fue manipulado, la etiqueta GCM no
 * coincide y se lanza RecordIntegrityError (la pantalla muestra estado "error").
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_ORDER_SETTINGS } from '../../domain/calculations';
import type { DailyClosing, Movement, OrderSettings, Product, Reception, Sale } from '../../domain/types';
import { getStorage } from '../db/database';
import { emitDataChanged } from '../dataEvents';
import type { RecordCipher } from '../secure/recordCipher';
import type { OutboxItem, RemoteMovement, SyncChange, SyncEntity } from './syncTypes';

// Contextos de cifrado (Additional Authenticated Data). Una fila copiada a otra no descifra.
const ctx = {
  product: (id: string) => `product:${id}`,
  movement: (id: string) => `movement:${id}`,
  photo: (id: string) => `movement-photo:${id}`,
  sale: (id: string) => `sale:${id}`,
  closing: (date: string) => `closing:${date}`,
  reception: (id: string) => `reception:${id}`,
  setting: (key: string) => `setting:${key}`,
  outbox: (entity: string, id: string) => `outbox:${entity}:${id}`,
};

interface PayloadRow {
  id: string;
  payload: string;
}

async function openAll<T>(cipher: RecordCipher, rows: PayloadRow[], context: (id: string) => string): Promise<T[]> {
  return Promise.all(rows.map((r) => cipher.open<T>(context(r.id), r.payload)));
}

// ---------- Lecturas ----------

export async function listProducts(): Promise<Product[]> {
  const { db, cipher } = await getStorage();
  const rows = await db.getAllAsync<PayloadRow>('SELECT id, payload FROM products;');
  const products = await openAll<Product>(cipher, rows, ctx.product);
  return products.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

/** Movimientos sin foto (liviano, para listas y cálculos). */
export async function listMovementsLight(businessDate?: string): Promise<Movement[]> {
  const { db, cipher } = await getStorage();
  const rows = businessDate
    ? await db.getAllAsync<PayloadRow>(
        'SELECT id, payload FROM movements WHERE business_date = ? ORDER BY created_at DESC;',
        businessDate,
      )
    : await db.getAllAsync<PayloadRow>('SELECT id, payload FROM movements ORDER BY created_at DESC;');
  const movements = await openAll<RemoteMovement>(cipher, rows, ctx.movement);
  return movements.map((m) => ({ ...m, photoBase64: null }));
}

/** Un movimiento con su foto (solo para la pantalla de detalle). */
export async function getMovement(id: string): Promise<Movement | null> {
  const { db, cipher } = await getStorage();
  const row = await db.getFirstAsync<PayloadRow & { photo: string | null }>(
    'SELECT id, payload, photo FROM movements WHERE id = ?;',
    id,
  );
  if (!row) return null;
  const movement = await cipher.open<RemoteMovement>(ctx.movement(row.id), row.payload);
  const photoBase64 = row.photo ? await cipher.open<string>(ctx.photo(row.id), row.photo, { cache: false }) : null;
  return { ...movement, photoBase64 };
}

export async function listSales(businessDate: string): Promise<Sale[]> {
  const { db, cipher } = await getStorage();
  const rows = await db.getAllAsync<PayloadRow>(
    'SELECT id, payload FROM sales WHERE business_date = ? ORDER BY created_at DESC;',
    businessDate,
  );
  return openAll<Sale>(cipher, rows, ctx.sale);
}

/** Ventas de un rango de días (para el pedido sugerido). */
export async function listSalesBetween(fromDate: string, toDate: string): Promise<Sale[]> {
  const { db, cipher } = await getStorage();
  const rows = await db.getAllAsync<PayloadRow>(
    'SELECT id, payload FROM sales WHERE business_date BETWEEN ? AND ? ORDER BY created_at DESC;',
    fromDate,
    toDate,
  );
  return openAll<Sale>(cipher, rows, ctx.sale);
}

export async function listReceptions(businessDate: string): Promise<Reception[]> {
  const { db, cipher } = await getStorage();
  const rows = await db.getAllAsync<PayloadRow>(
    'SELECT id, payload FROM receptions WHERE business_date = ? ORDER BY created_at DESC;',
    businessDate,
  );
  return openAll<Reception>(cipher, rows, ctx.reception);
}

export async function getOrderSettings(): Promise<OrderSettings> {
  const { db, cipher } = await getStorage();
  const row = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM settings WHERE key = 'order';");
  if (!row) return DEFAULT_ORDER_SETTINGS;
  return { ...DEFAULT_ORDER_SETTINGS, ...(await cipher.open<OrderSettings>(ctx.setting('order'), row.payload)) };
}

/** Configuración local del dueño (no se sincroniza). */
export async function saveOrderSettings(settings: OrderSettings): Promise<void> {
  const { db, cipher } = await getStorage();
  const payload = await cipher.seal(ctx.setting('order'), settings);
  await db.runAsync(
    "INSERT INTO settings (key, payload) VALUES ('order', ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload;",
    payload,
  );
  emitDataChanged();
}

export async function getClosing(businessDate: string): Promise<DailyClosing | null> {
  const { db, cipher } = await getStorage();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM closings WHERE business_date = ?;',
    businessDate,
  );
  return row ? cipher.open<DailyClosing>(ctx.closing(businessDate), row.payload) : null;
}

// ---------- Escrituras (con outbox) ----------

interface SealedOutbox {
  entity: SyncEntity;
  id: string;
  payload: string;
}

async function sealOutbox(cipher: RecordCipher, change: SyncChange): Promise<SealedOutbox> {
  return {
    entity: change.entity,
    id: change.id,
    payload: await cipher.seal(ctx.outbox(change.entity, change.id), change.data),
  };
}

async function enqueue(txn: SQLiteDatabase, item: SealedOutbox): Promise<void> {
  await txn.runAsync(
    'INSERT INTO sync_outbox (entity, entity_id, payload, created_at) VALUES (?, ?, ?, ?);',
    item.entity,
    item.id,
    item.payload,
    new Date().toISOString(),
  );
}

export async function saveProduct(p: Product): Promise<void> {
  const { db, cipher } = await getStorage();
  const sealed = await cipher.seal(ctx.product(p.id), p);
  const outbox = await sealOutbox(cipher, { entity: 'product', id: p.id, data: p });
  await db.withExclusiveTransactionAsync(async (txn) => {
    await upsertProduct(txn, p, sealed);
    await enqueue(txn, outbox);
  });
  emitDataChanged();
}

export async function addMovement(m: Movement): Promise<void> {
  const { db, cipher } = await getStorage();
  const { photoBase64, ...remote } = m; // las fotos no salen del teléfono
  const sealed = await cipher.seal(ctx.movement(m.id), remote);
  const sealedPhoto = photoBase64 ? await cipher.seal(ctx.photo(m.id), photoBase64) : null;
  const outbox = await sealOutbox(cipher, { entity: 'movement', id: m.id, data: remote });
  await db.withExclusiveTransactionAsync(async (txn) => {
    await insertMovement(txn, remote, sealed, sealedPhoto);
    await enqueue(txn, outbox);
  });
  emitDataChanged();
}

export async function addSale(s: Sale): Promise<void> {
  const { db, cipher } = await getStorage();
  const sealed = await cipher.seal(ctx.sale(s.id), s);
  const outbox = await sealOutbox(cipher, { entity: 'sale', id: s.id, data: s });
  await db.withExclusiveTransactionAsync(async (txn) => {
    await insertSale(txn, s, sealed);
    await enqueue(txn, outbox);
  });
  emitDataChanged();
}

/** Caja confirma una salida. La primera confirmación es la que vale (inmutable). */
export async function addReception(r: Reception): Promise<void> {
  const { db, cipher } = await getStorage();
  const sealed = await cipher.seal(ctx.reception(r.id), r);
  const outbox = await sealOutbox(cipher, { entity: 'reception', id: r.id, data: r });
  await db.withExclusiveTransactionAsync(async (txn) => {
    const existing = await txn.getFirstAsync<{ id: string }>('SELECT id FROM receptions WHERE id = ?;', r.id);
    if (existing) throw new Error('Esta salida ya fue confirmada.');
    await insertReception(txn, r, sealed);
    await enqueue(txn, outbox);
  });
  emitDataChanged();
}

export async function saveClosing(c: DailyClosing): Promise<void> {
  const { db, cipher } = await getStorage();
  const sealed = await cipher.seal(ctx.closing(c.businessDate), c);
  const outbox = await sealOutbox(cipher, { entity: 'closing', id: c.businessDate, data: c });
  await db.withExclusiveTransactionAsync(async (txn) => {
    await upsertClosing(txn, c, sealed);
    await enqueue(txn, outbox);
  });
  emitDataChanged();
}

async function upsertProduct(txn: SQLiteDatabase, p: Product, sealed: string): Promise<void> {
  // Last-writer-wins por updated_at (en claro solo para poder comparar).
  await txn.runAsync(
    `INSERT INTO products (id, updated_at, payload) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, payload = excluded.payload
     WHERE excluded.updated_at >= products.updated_at;`,
    p.id,
    p.updatedAt,
    sealed,
  );
}

async function insertMovement(
  txn: SQLiteDatabase,
  m: RemoteMovement,
  sealed: string,
  sealedPhoto: string | null,
): Promise<void> {
  // Inmutables: un reenvío del servidor no pisa la copia local (que puede tener foto).
  await txn.runAsync(
    'INSERT OR IGNORE INTO movements (id, business_date, created_at, payload, photo) VALUES (?, ?, ?, ?, ?);',
    m.id,
    m.businessDate,
    m.createdAt,
    sealed,
    sealedPhoto,
  );
}

async function insertSale(txn: SQLiteDatabase, s: Sale, sealed: string): Promise<void> {
  await txn.runAsync(
    'INSERT OR IGNORE INTO sales (id, business_date, created_at, payload) VALUES (?, ?, ?, ?);',
    s.id,
    s.businessDate,
    s.createdAt,
    sealed,
  );
}

async function insertReception(txn: SQLiteDatabase, r: Reception, sealed: string): Promise<void> {
  await txn.runAsync(
    'INSERT OR IGNORE INTO receptions (id, business_date, created_at, payload) VALUES (?, ?, ?, ?);',
    r.id,
    r.businessDate,
    r.createdAt,
    sealed,
  );
}

async function upsertClosing(txn: SQLiteDatabase, c: DailyClosing, sealed: string): Promise<void> {
  await txn.runAsync(
    `INSERT INTO closings (business_date, closed_at, payload) VALUES (?, ?, ?)
     ON CONFLICT(business_date) DO UPDATE SET closed_at = excluded.closed_at, payload = excluded.payload
     WHERE excluded.closed_at >= closings.closed_at;`,
    c.businessDate,
    c.closedAt,
    sealed,
  );
}

// ---------- Sincronización ----------

export async function pendingOutboxCount(): Promise<number> {
  const { db } = await getStorage();
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM sync_outbox;');
  return row?.n ?? 0;
}

export async function peekOutbox(limit: number): Promise<OutboxItem[]> {
  const { db, cipher } = await getStorage();
  const rows = await db.getAllAsync<{
    seq: number;
    entity: SyncEntity;
    entity_id: string;
    payload: string;
    attempts: number;
  }>('SELECT seq, entity, entity_id, payload, attempts FROM sync_outbox ORDER BY seq ASC LIMIT ?;', limit);
  return Promise.all(
    rows.map(async (r) => ({
      seq: r.seq,
      attempts: r.attempts,
      change: {
        entity: r.entity,
        id: r.entity_id,
        data: await cipher.open(ctx.outbox(r.entity, r.entity_id), r.payload, { cache: false }),
      } as SyncChange,
    })),
  );
}

export async function removeFromOutbox(seqs: number[]): Promise<void> {
  if (seqs.length === 0) return;
  const { db } = await getStorage();
  const placeholders = seqs.map(() => '?').join(',');
  await db.runAsync(`DELETE FROM sync_outbox WHERE seq IN (${placeholders});`, ...seqs);
}

export async function markOutboxAttempt(seqs: number[]): Promise<void> {
  if (seqs.length === 0) return;
  const { db } = await getStorage();
  const placeholders = seqs.map(() => '?').join(',');
  await db.runAsync(`UPDATE sync_outbox SET attempts = attempts + 1 WHERE seq IN (${placeholders});`, ...seqs);
}

/** Aplica cambios que vienen del servidor SIN volver a encolarlos. */
export async function applyRemoteChanges(changes: SyncChange[]): Promise<void> {
  if (changes.length === 0) return;
  const { db, cipher } = await getStorage();
  // Cifrar antes de abrir la transacción (la mantiene corta).
  const sealed = await Promise.all(
    changes.map(async (c) => {
      switch (c.entity) {
        case 'product':
          return { c, payload: await cipher.seal(ctx.product(c.id), c.data) };
        case 'movement':
          return { c, payload: await cipher.seal(ctx.movement(c.id), c.data) };
        case 'sale':
          return { c, payload: await cipher.seal(ctx.sale(c.id), c.data) };
        case 'closing':
          return { c, payload: await cipher.seal(ctx.closing(c.id), c.data) };
        case 'reception':
          return { c, payload: await cipher.seal(ctx.reception(c.id), c.data) };
      }
    }),
  );
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const { c, payload } of sealed) {
      switch (c.entity) {
        case 'product':
          await upsertProduct(txn, c.data, payload);
          break;
        case 'movement':
          await insertMovement(txn, c.data, payload, null);
          break;
        case 'sale':
          await insertSale(txn, c.data, payload);
          break;
        case 'closing':
          await upsertClosing(txn, c.data, payload);
          break;
        case 'reception':
          await insertReception(txn, c.data, payload);
          break;
      }
    }
  });
  emitDataChanged();
}

export async function getSyncState(key: string): Promise<string | null> {
  const { db } = await getStorage();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?;', key);
  return row?.value ?? null;
}

export async function setSyncState(key: string, value: string): Promise<void> {
  const { db } = await getStorage();
  await db.runAsync(
    'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    key,
    value,
  );
}
