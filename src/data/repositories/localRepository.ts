/**
 * Repositorio local (fuente de verdad del teléfono). Toda escritura:
 *   1) guarda la entidad y 2) encola el cambio en sync_outbox
 * dentro de UNA transacción exclusiva → nunca se pierde un cambio sin subir.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { DailyClosing, Movement, Product, Sale } from '../../domain/types';
import { getDatabase } from '../db/database';
import { emitDataChanged } from '../dataEvents';
import {
  type ClosingRow,
  type MovementRow,
  type ProductRow,
  type SaleRow,
  toClosing,
  toMovement,
  toProduct,
  toSale,
} from './mappers';
import type { OutboxItem, SyncChange } from './syncTypes';

// ---------- Lecturas ----------

export async function listProducts(): Promise<Product[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProductRow>('SELECT * FROM products ORDER BY active DESC, name ASC;');
  return rows.map(toProduct);
}

export async function listMovements(businessDate?: string): Promise<Movement[]> {
  const db = await getDatabase();
  const rows = businessDate
    ? await db.getAllAsync<MovementRow>(
        'SELECT * FROM movements WHERE business_date = ? ORDER BY created_at DESC;',
        businessDate,
      )
    : await db.getAllAsync<MovementRow>('SELECT * FROM movements ORDER BY created_at DESC;');
  return rows.map(toMovement);
}

/** Igual que listMovements pero sin cargar las fotos (más liviano para cálculos). */
export async function listMovementsLight(): Promise<Movement[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<MovementRow>(
    `SELECT id, kind, product_id, cold_room, pounds, unit_cost_cents, note, NULL AS photo_base64,
            recorded_by, business_date, created_at
       FROM movements ORDER BY created_at DESC;`,
  );
  return rows.map(toMovement);
}

export async function listSales(businessDate: string): Promise<Sale[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<SaleRow>(
    'SELECT * FROM sales WHERE business_date = ? ORDER BY created_at DESC;',
    businessDate,
  );
  return rows.map(toSale);
}

export async function getClosing(businessDate: string): Promise<DailyClosing | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ClosingRow>('SELECT * FROM closings WHERE business_date = ?;', businessDate);
  return row ? toClosing(row) : null;
}

export async function listClosings(limit = 30): Promise<DailyClosing[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ClosingRow>(
    'SELECT * FROM closings ORDER BY business_date DESC LIMIT ?;',
    limit,
  );
  return rows.map(toClosing);
}

// ---------- Escrituras (con outbox) ----------

async function enqueue(txn: SQLiteDatabase, change: SyncChange): Promise<void> {
  await txn.runAsync(
    'INSERT INTO sync_outbox (entity, entity_id, payload_json, created_at) VALUES (?, ?, ?, ?);',
    change.entity,
    change.id,
    JSON.stringify(change.data),
    new Date().toISOString(),
  );
}

export async function saveProduct(p: Product): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await upsertProduct(txn, p);
    await enqueue(txn, { entity: 'product', id: p.id, data: p });
  });
  emitDataChanged();
}

export async function addMovement(m: Movement): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await insertMovement(txn, m);
    const { photoBase64: _photo, ...remote } = m; // las fotos no salen del teléfono
    await enqueue(txn, { entity: 'movement', id: m.id, data: remote });
  });
  emitDataChanged();
}

export async function addSale(s: Sale): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await insertSale(txn, s);
    await enqueue(txn, { entity: 'sale', id: s.id, data: s });
  });
  emitDataChanged();
}

export async function saveClosing(c: DailyClosing): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await upsertClosing(txn, c);
    await enqueue(txn, { entity: 'closing', id: c.businessDate, data: c });
  });
  emitDataChanged();
}

async function upsertProduct(txn: SQLiteDatabase, p: Product): Promise<void> {
  await txn.runAsync(
    `INSERT INTO products (id, name, species, cost_per_lb_cents, price_per_lb_cents, active, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, species = excluded.species,
       cost_per_lb_cents = excluded.cost_per_lb_cents, price_per_lb_cents = excluded.price_per_lb_cents,
       active = excluded.active, updated_at = excluded.updated_at
     WHERE excluded.updated_at >= products.updated_at;`,
    p.id,
    p.name,
    p.species,
    p.costPerLbCents,
    p.pricePerLbCents,
    p.active ? 1 : 0,
    p.updatedAt,
  );
}

async function insertMovement(txn: SQLiteDatabase, m: Movement): Promise<void> {
  await txn.runAsync(
    `INSERT OR IGNORE INTO movements
       (id, kind, product_id, cold_room, pounds, unit_cost_cents, note, photo_base64, recorded_by, business_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    m.id,
    m.kind,
    m.productId,
    m.coldRoom,
    m.pounds,
    m.unitCostCents,
    m.note,
    m.photoBase64,
    m.recordedBy,
    m.businessDate,
    m.createdAt,
  );
}

async function insertSale(txn: SQLiteDatabase, s: Sale): Promise<void> {
  await txn.runAsync(
    `INSERT OR IGNORE INTO sales
       (id, product_id, pounds, unit_price_cents, unit_cost_cents, payment_method, recorded_by, business_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    s.id,
    s.productId,
    s.pounds,
    s.unitPriceCents,
    s.unitCostCents,
    s.paymentMethod,
    s.recordedBy,
    s.businessDate,
    s.createdAt,
  );
}

async function upsertClosing(txn: SQLiteDatabase, c: DailyClosing): Promise<void> {
  await txn.runAsync(
    `INSERT INTO closings (business_date, cash_counted_cents, notes, closed_by, closed_at, summary_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(business_date) DO UPDATE SET
       cash_counted_cents = excluded.cash_counted_cents, notes = excluded.notes,
       closed_by = excluded.closed_by, closed_at = excluded.closed_at, summary_json = excluded.summary_json
     WHERE excluded.closed_at >= closings.closed_at;`,
    c.businessDate,
    c.cashCountedCents,
    c.notes,
    c.closedBy,
    c.closedAt,
    JSON.stringify(c.summary),
  );
}

// ---------- Sincronización ----------

export async function pendingOutboxCount(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM sync_outbox;');
  return row?.n ?? 0;
}

export async function peekOutbox(limit: number): Promise<OutboxItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    seq: number;
    entity: SyncChange['entity'];
    entity_id: string;
    payload_json: string;
    attempts: number;
  }>('SELECT seq, entity, entity_id, payload_json, attempts FROM sync_outbox ORDER BY seq ASC LIMIT ?;', limit);
  return rows.map((r) => ({
    seq: r.seq,
    attempts: r.attempts,
    change: { entity: r.entity, id: r.entity_id, data: JSON.parse(r.payload_json) } as SyncChange,
  }));
}

export async function removeFromOutbox(seqs: number[]): Promise<void> {
  if (seqs.length === 0) return;
  const db = await getDatabase();
  const placeholders = seqs.map(() => '?').join(',');
  await db.runAsync(`DELETE FROM sync_outbox WHERE seq IN (${placeholders});`, ...seqs);
}

export async function markOutboxAttempt(seqs: number[]): Promise<void> {
  if (seqs.length === 0) return;
  const db = await getDatabase();
  const placeholders = seqs.map(() => '?').join(',');
  await db.runAsync(`UPDATE sync_outbox SET attempts = attempts + 1 WHERE seq IN (${placeholders});`, ...seqs);
}

/** Aplica cambios que vienen del servidor SIN volver a encolarlos. */
export async function applyRemoteChanges(changes: SyncChange[]): Promise<void> {
  if (changes.length === 0) return;
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const c of changes) {
      switch (c.entity) {
        case 'product':
          await upsertProduct(txn, c.data);
          break;
        case 'movement':
          await insertMovement(txn, { ...c.data, photoBase64: null });
          break;
        case 'sale':
          await insertSale(txn, c.data);
          break;
        case 'closing':
          await upsertClosing(txn, c.data);
          break;
      }
    }
  });
  emitDataChanged();
}

export async function getSyncState(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?;', key);
  return row?.value ?? null;
}

export async function setSyncState(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    key,
    value,
  );
}
