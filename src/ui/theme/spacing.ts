/** Escala de 4 puntos. 12 se repite mucho en formularios, por eso es un paso con nombre (md). */
export const spacing = {
  /** Solo para título + subtítulo pegados. */
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16, // borde de pantalla
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Área táctil mínima (HIG 44pt / Material 48dp). */
export const touchTarget = 48;
