import type { TextStyle } from 'react-native';

import { colors } from './colors';

/**
 * Escala tipográfica (basada en los estilos de texto de Apple).
 * Las pantallas NUNCA usan fontSize directo: <AppText variant="headline">.
 */
export const type = {
  largeTitle: { fontSize: 34, fontWeight: '800', color: colors.text },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  headline: { fontSize: 17, fontWeight: '600', color: colors.text },
  body: { fontSize: 17, fontWeight: '400', color: colors.text },
  callout: { fontSize: 16, fontWeight: '400', color: colors.text },
  subhead: { fontSize: 15, fontWeight: '400', color: colors.muted },
  footnote: { fontSize: 13, fontWeight: '400', color: colors.muted },
  /** Estado o aviso: mismo tamaño que footnote/subhead pero con peso para que se note. */
  footnoteStrong: { fontSize: 13, fontWeight: '600', color: colors.muted },
  subheadStrong: { fontSize: 15, fontWeight: '600', color: colors.muted },
  caption: { fontSize: 12, fontWeight: '400', color: colors.muted },
  /** Texto de chips de selección. */
  chip: { fontSize: 15, fontWeight: '600', color: colors.text },
  /** Encabezado de sección: MAYÚSCULAS pequeñas. */
  overline: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  /** Montos y libras: alineados en columna. */
  amount: { fontSize: 17, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  amountLarge: { fontSize: 22, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  /** La cifra principal de una pantalla (venta del día). */
  amountHero: { fontSize: 40, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  /** Texto dentro de los campos de entrada (números grandes y fáciles de leer). */
  input: { fontSize: 20, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  button: { fontSize: 17, fontWeight: '700' },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
