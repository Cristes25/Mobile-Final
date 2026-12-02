/**
 * Almacenamiento local con DOS capas de cifrado:
 *
 *  Capa 1 — por registro (SIEMPRE): cada fila se guarda cifrada con AES-256-GCM
 *           (expo-crypto). Funciona en Expo Go y en builds nativos.
 *  Capa 2 — archivo completo (builds nativos): SQLCipher cifra el archivo .db.
 *           En Expo Go no existe SQLCipher; `PRAGMA key` se ignora y queda solo la capa 1.
 *
 * Ambas llaves salen del KeyStore/Keychain y son distintas.
 */
import * as SQLite from 'expo-sqlite';

import { createExpoAeadPort } from '../secure/expoAead';
import { createRecordCipher, type RecordCipher } from '../secure/recordCipher';
import { getOrCreateDatabaseKey, getOrCreateRecordKey } from '../secure/secureStorage';
import { runMigrations } from './migrations';

const DB_NAME = 'carniceria.db';

export interface StorageProtection {
  /** Capa 1: AES-256-GCM por registro. */
  recordEncryption: true;
  /** Capa 2: SQLCipher sobre el archivo (false en Expo Go). */
  fileEncryption: boolean;
}

export interface Storage {
  db: SQLite.SQLiteDatabase;
  cipher: RecordCipher;
  protection: StorageProtection;
}

let storagePromise: Promise<Storage> | null = null;

export function getStorage(): Promise<Storage> {
  if (!storagePromise) {
    storagePromise = openStorage().catch((error: unknown) => {
      storagePromise = null; // permite reintentar
      throw error;
    });
  }
  return storagePromise;
}

async function openStorage(): Promise<Storage> {
  const [dbKey, recordKey] = await Promise.all([getOrCreateDatabaseKey(), getOrCreateRecordKey()]);
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  // Capa 2. La llave es hex generado por nosotros (64 caracteres [0-9a-f]), por eso
  // es seguro interpolarla; PRAGMA no acepta parámetros enlazados.
  await db.execAsync(`PRAGMA key = "x'${dbKey}'";`);
  const cipherRow = await db.getFirstAsync<{ cipher_version?: string }>('PRAGMA cipher_version;');
  const fileEncryption = !!cipherRow?.cipher_version;
  // Con SQLCipher, una llave incorrecta falla aquí ("file is not a database").
  await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master;');
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  await runMigrations(db);

  // Capa 1.
  const cipher = createRecordCipher(await createExpoAeadPort(recordKey));

  return { db, cipher, protection: { recordEncryption: true, fileEncryption } };
}

export async function getStorageProtection(): Promise<StorageProtection> {
  return (await getStorage()).protection;
}

export async function closeStorage(): Promise<void> {
  if (!storagePromise) return;
  const pending = storagePromise;
  storagePromise = null;
  try {
    const { db, cipher } = await pending;
    cipher.clearCache();
    await db.closeAsync();
  } catch {
    // Ya estaba cerrada o nunca abrió.
  }
}
