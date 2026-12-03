/**
 * Íconos por significado: SF Symbols en iOS, Material Symbols en Android (expo-symbols).
 * Las pantallas piden <Icon name="sale" />, nunca un nombre de plataforma ni un emoji.
 * `web` = Material Symbols (solo para la vista previa de diseño en navegador).
 */
import type { SymbolViewProps } from 'expo-symbols';

type SymbolName = Extract<SymbolViewProps['name'], { ios?: unknown }>;

export const icons = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  coldRoom: { ios: 'snowflake', android: 'ac_unit', web: 'ac_unit' },
  receive: { ios: 'tray.and.arrow.down.fill', android: 'move_to_inbox', web: 'move_to_inbox' },
  sale: { ios: 'banknote.fill', android: 'point_of_sale', web: 'point_of_sale' },
  closing: { ios: 'book.closed.fill', android: 'receipt_long', web: 'receipt_long' },
  order: { ios: 'truck.box.fill', android: 'local_shipping', web: 'local_shipping' },
  product: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  lock: { ios: 'lock.shield.fill', android: 'shield', web: 'shield' },
  unlock: { ios: 'faceid', android: 'lock', web: 'lock' },
  success: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  danger: { ios: 'xmark.circle.fill', android: 'error', web: 'error' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  pending: { ios: 'clock', android: 'schedule', web: 'schedule' },
  sync: { ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' },
  offline: { ios: 'wifi.slash', android: 'cloud_off', web: 'cloud_off' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  scale: { ios: 'scalemass.fill', android: 'scale', web: 'scale' },
  store: { ios: 'storefront.fill', android: 'storefront', web: 'storefront' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof icons;
