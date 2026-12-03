/** Escala de 4 puntos (12 y 20 se repiten mucho, por eso son pasos con nombre). */
export const spacing = {
  /** Solo para título + subtítulo pegados. */
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16, // borde de pantalla
  xl: 20, // relleno de tarjetas
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Área táctil mínima (HIG 44pt / Material 48dp). */
export const touchTarget = 48;
