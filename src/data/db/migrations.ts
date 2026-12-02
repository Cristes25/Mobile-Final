import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Cada entrada sube user_version en 1. Nunca editar una migración ya publicada.
 * (La v1 se reescribió antes de la primera instalación para pasar al cifrado por registro.)
 *
 * Solo quedan en claro los campos necesarios para buscar y ordenar (ids, fechas).
 * Todo lo demás (libras, costos, precios, notas, fotos, resúmenes) va en `payload`
 * cifrado con AES-256-GCM.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE products (
    id TEXT PRIMARY KEY NOT NULL,
    updated_at TEXT NOT NULL,
    payload TEXT NOT NULL
  );
  CREATE TABLE movements (
    id TEXT PRIMARY KEY NOT NULL,
    business_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    photo TEXT
  );
  CREATE INDEX idx_movements_date ON movements (business_date);
  CREATE TABLE sales (
    id TEXT PRIMARY KEY NOT NULL,
    business_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
  );
  CREATE INDEX idx_sales_date ON sales (business_date);
  CREATE TABLE closings (
    business_date TEXT PRIMARY KEY NOT NULL,
    closed_at TEXT NOT NULL,
    payload TEXT NOT NULL
  );
  -- Patrón "outbox": cada escritura local deja aquí un cambio pendiente de subir (también cifrado).
  CREATE TABLE sync_outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE sync_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v2: caja confirma lo que recibe de bodega + configuración local (pedido sugerido).
  `
  CREATE TABLE receptions (
    id TEXT PRIMARY KEY NOT NULL,
    business_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
  );
  CREATE INDEX idx_receptions_date ON receptions (business_date);
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL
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
