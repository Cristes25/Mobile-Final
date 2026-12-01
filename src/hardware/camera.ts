/**
 * Cámara: foto de la hoja del cuaderno de bodega o de la factura del proveedor.
 * - Solo cámara (no se pide acceso a la galería: photosPermission=false en app.json).
 * - La imagen se devuelve como base64 comprimido y se guarda DENTRO de la base
 *   cifrada; el archivo temporal de la cámara no se conserva.
 */
import * as ImagePicker from 'expo-image-picker';

export type PhotoResult =
  | { ok: true; base64: string }
  | { ok: false; reason: 'cancelled' | 'denied' | 'failed'; message: string };

const MAX_BASE64_LENGTH = 1_500_000; // ~1.1 MB

export async function takeEvidencePhoto(): Promise<PhotoResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return {
        ok: false,
        reason: 'denied',
        message: 'Sin permiso de cámara. Puedes activarlo en Ajustes del teléfono.',
      };
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      quality: 0.35,
      base64: true,
      exif: false, // no guardar GPS ni metadatos del teléfono
      allowsEditing: false,
    });
    if (result.canceled) return { ok: false, reason: 'cancelled', message: 'Foto cancelada.' };
    const base64 = result.assets[0]?.base64;
    if (!base64) return { ok: false, reason: 'failed', message: 'No se pudo leer la foto.' };
    if (base64.length > MAX_BASE64_LENGTH) {
      return { ok: false, reason: 'failed', message: 'La foto es demasiado grande. Intenta de nuevo con menos zoom.' };
    }
    return { ok: true, base64 };
  } catch {
    return { ok: false, reason: 'failed', message: 'La cámara no está disponible.' };
  }
}
