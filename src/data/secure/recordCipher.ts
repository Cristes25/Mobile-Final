/**
 * Cifrado por registro (capa 1): cada fila se guarda en SQLite como
 *   "v1:" + base64( IV(12) | ciphertext | tag GCM(16) )
 * con AES-256-GCM. Funciona en Expo Go (no necesita SQLCipher).
 *
 * El "contexto" (p. ej. "sale:<id>") va como Additional Authenticated Data:
 * si alguien copia el cifrado de una fila a otra, el descifrado falla.
 *
 * Este módulo es puro: la primitiva AES se inyecta (AeadPort), por eso se
 * prueba con WebCrypto real en Jest (src/__tests__/recordCipher.test.ts).
 */

export interface AeadPort {
  /** Cifra y devuelve IV|ciphertext|tag en base64. */
  encrypt(plaintext: Uint8Array, aad: Uint8Array): Promise<string>;
  /** Recibe IV|ciphertext|tag en base64. Debe lanzar si la etiqueta GCM no coincide. */
  decrypt(sealedBase64: string, aad: Uint8Array): Promise<Uint8Array>;
}

export interface RecordCipher {
  seal(context: string, value: unknown): Promise<string>;
  open<T>(context: string, sealed: string, options?: { cache?: boolean }): Promise<T>;
  clearCache(): void;
}

export class RecordIntegrityError extends Error {
  constructor(context: string) {
    super(`No se pudo descifrar el registro ${context.split(':')[0]} (dañado o manipulado).`);
    this.name = 'RecordIntegrityError';
  }
}

const PREFIX = 'v1:';
const MAX_CACHE_ENTRIES = 20_000;

export function createRecordCipher(port: AeadPort): RecordCipher {
  // Caché por texto cifrado: cada cifrado lleva un IV aleatorio, así que el mismo
  // texto cifrado siempre corresponde al mismo valor (nunca queda desactualizado).
  // Evita re-descifrar todo el historial en cada recarga de pantalla.
  const cache = new Map<string, unknown>();

  return {
    async seal(context, value) {
      const sealed = await port.encrypt(utf8Encode(JSON.stringify(value)), utf8Encode(context));
      return PREFIX + sealed;
    },

    async open<T>(context: string, sealed: string, options?: { cache?: boolean }): Promise<T> {
      const useCache = options?.cache !== false;
      const cacheKey = `${context}|${sealed}`;
      if (useCache && cache.has(cacheKey)) return cache.get(cacheKey) as T;
      if (!sealed.startsWith(PREFIX)) throw new RecordIntegrityError(context);
      let value: T;
      try {
        const bytes = await port.decrypt(sealed.slice(PREFIX.length), utf8Encode(context));
        value = JSON.parse(utf8Decode(bytes)) as T;
      } catch {
        throw new RecordIntegrityError(context);
      }
      if (useCache) {
        if (cache.size >= MAX_CACHE_ENTRIES) cache.clear();
        cache.set(cacheKey, value);
      }
      return value;
    },

    clearCache() {
      cache.clear();
    },
  };
}

// ---------- UTF-8 (sin depender de TextEncoder/TextDecoder del motor JS) ----------

export function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let cp = text.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (low - 0xdc00);
        i++;
      }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return Uint8Array.from(out);
}

export function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i++];
    let cp: number;
    if (b < 0x80) cp = b;
    else if (b < 0xe0) cp = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
    else if (b < 0xf0) cp = ((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    else
      cp = ((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    if (cp >= 0x10000) {
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else {
      out += String.fromCharCode(cp);
    }
  }
  return out;
}
