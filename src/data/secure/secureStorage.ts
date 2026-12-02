/**
 * Único punto de acceso a iOS Keychain / Android KeyStore (vía expo-secure-store).
 * Regla del CLAUDE.md: CERO llaves en texto plano. Nada de AsyncStorage.
 */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import type { Session } from '../../domain/types';

const KEYS = {
  dbKey: 'carniceria.db_key.v1',
  recordKey: 'carniceria.record_key.v1',
  token: 'carniceria.session_token.v1',
  session: 'carniceria.session.v1',
} as const;

/** Solo con el teléfono desbloqueado y nunca se migra a otro dispositivo ni a backups. */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/**
 * Llave de 256 bits para SQLCipher. Se genera una sola vez con el CSPRNG del
 * sistema y vive solamente en el KeyStore/Keychain.
 */
export function getOrCreateDatabaseKey(): Promise<string> {
  return getOrCreateKey(KEYS.dbKey);
}

/**
 * Llave AES-256 para el cifrado por registro (capa 1, funciona en Expo Go).
 * Separada de la llave de SQLCipher: comprometer una no revela la otra.
 */
export function getOrCreateRecordKey(): Promise<string> {
  return getOrCreateKey(KEYS.recordKey);
}

async function getOrCreateKey(name: string): Promise<string> {
  const existing = await SecureStore.getItemAsync(name, OPTIONS);
  if (existing && /^[0-9a-f]{64}$/.test(existing)) return existing;
  const key = toHex(await Crypto.getRandomBytesAsync(32));
  await SecureStore.setItemAsync(name, key, OPTIONS);
  return key;
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.token, OPTIONS);
}

export async function saveSession(session: Session, token: string | null): Promise<void> {
  if (token) await SecureStore.setItemAsync(KEYS.token, token, OPTIONS);
  else await SecureStore.deleteItemAsync(KEYS.token, OPTIONS);
  await SecureStore.setItemAsync(KEYS.session, JSON.stringify(session), OPTIONS);
}

export async function loadSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(KEYS.session, OPTIONS);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (
      typeof parsed.username === 'string' &&
      (parsed.role === 'dueno' || parsed.role === 'bodega' || parsed.role === 'caja') &&
      typeof parsed.localOnly === 'boolean'
    ) {
      return { username: parsed.username, role: parsed.role, localOnly: parsed.localOnly };
    }
  } catch {
    // Valor corrupto: se trata como sesión inexistente.
  }
  return null;
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEYS.token, OPTIONS);
  await SecureStore.deleteItemAsync(KEYS.session, OPTIONS);
}
