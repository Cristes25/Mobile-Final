/**
 * Base de datos local cifrada con SQLCipher (expo-sqlite + plugin useSQLCipher).
 * La llave sale del KeyStore/Keychain; el archivo .db en disco es ilegible sin ella.
 */
import * as SQLite from 'expo-sqlite';

import { getOrCreateDatabaseKey } from '../secure/secureStorage';
import { runMigrations } from './migrations';

const DB_NAME = 'carniceria.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openEncrypted().catch((error: unknown) => {
      dbPromise = null; // permite reintentar
      throw error;
    });
  }
  return dbPromise;
}

async function openEncrypted(): Promise<SQLite.SQLiteDatabase> {
  const key = await getOrCreateDatabaseKey();
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  // La llave es hex generado por nosotros (64 caracteres [0-9a-f]), por eso es
  // seguro interpolarla; PRAGMA no acepta parámetros enlazados.
  await db.execAsync(`PRAGMA key = "x'${key}'";`);
  // Si la llave no corresponde, SQLCipher falla aquí ("file is not a database").
  await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master;');
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  await runMigrations(db);
  return db;
}

export async function closeDatabase(): Promise<void> {
  if (!dbPromise) return;
  const pending = dbPromise;
  dbPromise = null;
  try {
    const db = await pending;
    await db.closeAsync();
  } catch {
    // Ya estaba cerrada o nunca abrió.
  }
}
