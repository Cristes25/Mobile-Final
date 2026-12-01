import type { SQLiteDatabase } from 'expo-sqlite';

/** Cada entrada sube user_version en 1. Nunca editar una migración ya publicada. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE products (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    species TEXT NOT NULL,
    cost_per_lb_cents INTEGER NOT NULL,
    price_per_lb_cents INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE movements (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('entrada','salida')),
    product_id TEXT NOT NULL,
    cold_room TEXT NOT NULL,
    pounds REAL NOT NULL CHECK (pounds > 0),
    unit_cost_cents INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    photo_base64 TEXT,
    recorded_by TEXT NOT NULL,
    business_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_movements_date ON movements (business_date);
  CREATE TABLE sales (
    id TEXT PRIMARY KEY NOT NULL,
    product_id TEXT NOT NULL,
    pounds REAL NOT NULL CHECK (pounds > 0),
    unit_price_cents INTEGER NOT NULL,
    unit_cost_cents INTEGER NOT NULL,
    payment_method TEXT NOT NULL,
    recorded_by TEXT NOT NULL,
    business_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_sales_date ON sales (business_date);
  CREATE TABLE closings (
    business_date TEXT PRIMARY KEY NOT NULL,
    cash_counted_cents INTEGER NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    closed_by TEXT NOT NULL,
    closed_at TEXT NOT NULL,
    summary_json TEXT NOT NULL
  );
  -- Patrón "outbox": cada escritura local deja aquí un cambio pendiente de subir.
  CREATE TABLE sync_outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE sync_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(sql);
      await txn.execAsync(`PRAGMA user_version = ${next};`);
    });
    version = next;
  }
}
