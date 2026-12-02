/**
 * Implementación de AeadPort con el AES-256-GCM nativo de expo-crypto
 * (CryptoKit en iOS, javax.crypto en Android). Incluido en Expo Go.
 */
import * as Crypto from 'expo-crypto';

import type { AeadPort } from './recordCipher';

export async function createExpoAeadPort(hexKey: string): Promise<AeadPort> {
  const key = await Crypto.AESEncryptionKey.import(hexKey, 'hex');
  return {
    async encrypt(plaintext, aad) {
      const sealed = await Crypto.aesEncryptAsync(plaintext, key, { additionalData: aad });
      return sealed.combined('base64');
    },
    async decrypt(sealedBase64, aad) {
      const sealed = Crypto.AESSealedData.fromCombined(sealedBase64);
      return Crypto.aesDecryptAsync(sealed, key, { additionalData: aad });
    },
  };
}
