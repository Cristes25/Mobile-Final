/**
 * Hoja de compartir del sistema (WhatsApp, SMS, correo…). API de React Native,
 * sin dependencias nuevas ni permisos. Nunca lanza.
 */
import { Share } from 'react-native';

export type ShareResult = { ok: true; shared: boolean } | { ok: false; message: string };

export async function shareText(message: string, title: string): Promise<ShareResult> {
  try {
    const res = await Share.share({ message, title });
    return { ok: true, shared: res.action === Share.sharedAction };
  } catch {
    return { ok: false, message: 'No se pudo abrir la opción de compartir.' };
  }
}
