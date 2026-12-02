/**
 * Íconos por significado: SF Symbols en iOS, Material Symbols en Android (expo-symbols).
 * Las pantallas piden <Icon name="sale" />, nunca un nombre de plataforma ni un emoji.
 */
import type { SymbolViewProps } from 'expo-symbols';

type SymbolName = Extract<SymbolViewProps['name'], { ios?: unknown }>;

export const icons = {
  home: { ios: 'house.fill', android: 'home' },
  coldRoom: { ios: 'snowflake', android: 'ac_unit' },
  receive: { ios: 'tray.and.arrow.down.fill', android: 'move_to_inbox' },
  sale: { ios: 'banknote.fill', android: 'point_of_sale' },
  closing: { ios: 'book.closed.fill', android: 'receipt_long' },
  order: { ios: 'truck.box.fill', android: 'local_shipping' },
  product: { ios: 'shippingbox.fill', android: 'inventory_2' },
  add: { ios: 'plus', android: 'add' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  lock: { ios: 'lock.shield.fill', android: 'shield' },
  unlock: { ios: 'faceid', android: 'lock' },
  success: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  danger: { ios: 'xmark.circle.fill', android: 'error' },
  info: { ios: 'info.circle.fill', android: 'info' },
  pending: { ios: 'clock', android: 'schedule' },
  sync: { ios: 'arrow.triangle.2.circlepath', android: 'sync' },
  offline: { ios: 'wifi.slash', android: 'cloud_off' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  edit: { ios: 'pencil', android: 'edit' },
  scale: { ios: 'scalemass.fill', android: 'scale' },
  store: { ios: 'storefront.fill', android: 'storefront' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof icons;
