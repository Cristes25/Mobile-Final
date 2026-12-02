/**
 * Vibración de resultado (expo-haptics). Regla: una por acción del usuario, en el mismo
 * momento que el cambio visual, y nunca como único aviso (la pantalla siempre muestra
 * un mensaje). Nunca lanza: muchos teléfonos tienen la vibración apagada.
 */
import * as Haptics from 'expo-haptics';

function fire(task: () => Promise<void>): void {
  task().catch(() => undefined);
}

export const haptics = {
  /** Se guardó (venta, recepción, salida, cierre, producto). */
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** No se pudo guardar o falló la verificación. */
  error: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  /** Se guardó pero con algo que revisar (p. ej. diferencia con bodega). */
  warning: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
