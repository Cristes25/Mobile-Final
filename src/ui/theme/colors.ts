/**
 * Paleta "libro contable": papel crema, tinta vino, detalles dorados.
 * Modo claro fijo (app.json → userInterfaceStyle: "light"): se usa en mostradores con mucha luz.
 * Valores fijos: también se pueden usar en estilos de Reanimated (los PlatformColor no).
 */
export const colors = {
  // Marca
  primary: '#7B1E2B', // vino
  primaryPressed: '#5E1520',
  primaryDeep: '#4A1019', // fondo de tarjetas destacadas (degradado)
  primarySoft: '#F2E2E0',
  onPrimary: '#FFF8EE', // crema sobre vino
  onPrimaryMuted: 'rgba(255, 248, 238, 0.72)',
  gold: '#B48A4A',
  goldInk: '#8A6631', // dorado con contraste suficiente para texto pequeño
  goldSoft: '#EFE2C8',
  goldOnPrimary: '#E7C990', // dorado sobre vino

  // Superficies
  bg: '#F6F1E9', // papel
  card: '#FFFDF8',
  input: '#FFFDF8',
  inputDisabled: '#F0E9DE',
  tint: '#F3E9DB', // fondo de íconos y chips sin seleccionar

  // Texto (tinta)
  text: '#2A1F1A',
  muted: '#7A6C61',
  placeholder: '#A89A8E',

  // Líneas
  border: '#E6DBCC',
  separator: '#ECE3D6',
  rule: '#D9C7A8', // línea dorada tenue (renglón del libro)

  // Estado (tinta oscura sobre fondo suave → contraste AA)
  success: '#2E6B4E',
  successSoft: '#E3EFE6',
  warning: '#8F5D0E',
  warningSoft: '#F8ECD3',
  danger: '#A3271D',
  dangerSoft: '#F6E0DC',
  info: '#2F5275',
  infoSoft: '#E2EAF2',
} as const;

export type Tone = 'success' | 'warning' | 'danger' | 'info';

export const toneColors: Record<Tone, { fg: string; bg: string }> = {
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
};

/** Degradado de la tarjeta destacada (con color sólido de respaldo). */
export const heroGradient = `linear-gradient(160deg, #8A2433 0%, ${colors.primaryPressed} 55%, ${colors.primaryDeep} 100%)`;
