/// <reference types="node" />
/**
 * Pruebas del cifrado por registro con AES-256-GCM REAL (WebCrypto de Node),
 * mismo formato que expo-crypto: base64( IV(12) | ciphertext | tag(16) ).
 */
import { webcrypto } from 'node:crypto';

import {
  type AeadPort,
  createRecordCipher,
  RecordIntegrityError,
  utf8Decode,
  utf8Encode,
} from '../data/secure/recordCipher';

const subtle = webcrypto.subtle;
/** TS 6: WebCrypto exige Uint8Array respaldado por ArrayBuffer (no SharedArrayBuffer). */
const bs = (u: Uint8Array) => u as Uint8Array<ArrayBuffer>;

async function webCryptoPort(rawKey: Uint8Array): Promise<AeadPort & { encryptCalls: number }> {
  const key = await subtle.importKey('raw', bs(rawKey), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const port = {
    encryptCalls: 0,
    async encrypt(plaintext: Uint8Array, aad: Uint8Array) {
      port.encryptCalls++;
      const iv = webcrypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bs(aad) }, key, bs(plaintext)));
      return Buffer.concat([iv, ct]).toString('base64');
    },
    async decrypt(sealed: string, aad: Uint8Array) {
      const bytes = Buffer.from(sealed, 'base64');
      const iv = bytes.subarray(0, 12);
      const ct = bytes.subarray(12);
      return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: bs(aad) }, key, ct));
    },
  };
  return port;
}

const keyA = webcrypto.getRandomValues(new Uint8Array(32));
const keyB = webcrypto.getRandomValues(new Uint8Array(32));

const sale = {
  id: 'venta-1',
  productId: 'posta',
  pounds: 2.5,
  unitPriceCents: 12000,
  unitCostCents: 9000,
  paymentMethod: 'efectivo',
  recordedBy: 'Doña Martha',
  businessDate: '2026-12-02',
  createdAt: '2026-12-02T15:00:00Z',
};

describe('cifrado por registro (AES-256-GCM)', () => {
  it('cifra y descifra sin perder datos (incluye tildes y emojis)', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    const value = { ...sale, note: 'Costilla de cerdo, niño 🥩' };
    const sealed = await cipher.seal('sale:venta-1', value);
    expect(sealed.startsWith('v1:')).toBe(true);
    expect(await cipher.open('sale:venta-1', sealed)).toEqual(value);
  });

  it('lo que queda en la base NO contiene datos legibles', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    const sealed = await cipher.seal('sale:venta-1', sale);
    for (const secret of ['12000', '9000', 'Martha', 'efectivo', 'posta', '2.5']) {
      expect(sealed).not.toContain(secret);
    }
  });

  it('el mismo dato cifrado dos veces da textos distintos (IV aleatorio)', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    expect(await cipher.seal('sale:venta-1', sale)).not.toBe(await cipher.seal('sale:venta-1', sale));
  });

  it('detecta manipulación: un byte cambiado hace fallar el descifrado', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    const sealed = await cipher.seal('sale:venta-1', sale);
    const bytes = Buffer.from(sealed.slice(3), 'base64');
    bytes[20] ^= 0x01;
    const tampered = `v1:${bytes.toString('base64')}`;
    await expect(cipher.open('sale:venta-1', tampered)).rejects.toBeInstanceOf(RecordIntegrityError);
  });

  it('una fila copiada a otro registro no descifra (contexto como AAD)', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    const sealed = await cipher.seal('sale:venta-1', sale);
    await expect(cipher.open('sale:venta-2', sealed)).rejects.toBeInstanceOf(RecordIntegrityError);
    await expect(cipher.open('product:venta-1', sealed)).rejects.toBeInstanceOf(RecordIntegrityError);
  });

  it('sin la llave correcta no se puede leer', async () => {
    const sealed = await createRecordCipher(await webCryptoPort(keyA)).seal('sale:venta-1', sale);
    const other = createRecordCipher(await webCryptoPort(keyB));
    await expect(other.open('sale:venta-1', sealed)).rejects.toBeInstanceOf(RecordIntegrityError);
  });

  it('rechaza datos guardados en claro (sin el prefijo de versión)', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    await expect(cipher.open('sale:venta-1', JSON.stringify(sale))).rejects.toBeInstanceOf(RecordIntegrityError);
  });

  it('el mensaje de error no filtra el id del registro', async () => {
    const cipher = createRecordCipher(await webCryptoPort(keyA));
    await expect(cipher.open('sale:secreto-123', 'v1:AAAA')).rejects.toThrow(/sale/);
    await expect(cipher.open('sale:secreto-123', 'v1:AAAA')).rejects.not.toThrow(/secreto-123/);
  });

  it('usa caché: no vuelve a descifrar el mismo registro, salvo que se pida', async () => {
    const port = await webCryptoPort(keyA);
    const decrypt = jest.spyOn(port, 'decrypt');
    const cipher = createRecordCipher(port);
    const sealed = await cipher.seal('sale:venta-1', sale);
    await cipher.open('sale:venta-1', sealed);
    await cipher.open('sale:venta-1', sealed);
    expect(decrypt).toHaveBeenCalledTimes(1);
    await cipher.open('sale:venta-1', sealed, { cache: false });
    expect(decrypt).toHaveBeenCalledTimes(2);
    cipher.clearCache();
    await cipher.open('sale:venta-1', sealed);
    expect(decrypt).toHaveBeenCalledTimes(3);
  });
});

describe('utf8', () => {
  it('coincide con Buffer en texto con caracteres especiales', () => {
    const text = 'Carnicería “El Buen Corte” – ñ 🥩🐖 C$ 1,250.50';
    expect(Buffer.from(utf8Encode(text)).toString('utf8')).toBe(text);
    expect(utf8Decode(new Uint8Array(Buffer.from(text, 'utf8')))).toBe(text);
  });
});
