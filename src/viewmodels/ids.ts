import * as Crypto from 'expo-crypto';

/** UUID v4 del CSPRNG del sistema: ids únicos entre teléfonos sin coordinación. */
export function newId(): string {
  return Crypto.randomUUID();
}
