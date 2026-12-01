/**
 * Biometría (huella / Face ID) para proteger costos y ganancias.
 * Si el teléfono no tiene biometría registrada, el sistema ofrece el PIN/patrón
 * del dispositivo como respaldo (disableDeviceFallback: false).
 */
import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'unavailable' | 'failed'; message: string };

export async function authenticateOwner(promptMessage: string): Promise<BiometricResult> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = hasHardware && (await LocalAuthentication.isEnrolledAsync());
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (!enrolled && level === LocalAuthentication.SecurityLevel.NONE) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Este teléfono no tiene huella, rostro ni PIN configurado. Configúralo en Ajustes para ver los reportes.',
      };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });
    if (result.success) return { ok: true };
    if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') {
      return { ok: false, reason: 'cancelled', message: 'Verificación cancelada.' };
    }
    return { ok: false, reason: 'failed', message: 'No se pudo verificar tu identidad.' };
  } catch {
    return { ok: false, reason: 'failed', message: 'No se pudo usar la biometría en este teléfono.' };
  }
}
