import type { TextStyle } from 'react-native';

import { colors } from './colors';
import { fonts } from './fonts';

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

/**
 * Escala tipográfica. Serif (Fraunces) para títulos y cifras; Inter para la interfaz.
 * Las pantallas NUNCA usan fontSize/fontFamily directo: <AppText variant="headline">.
 */
export const type = {
  // Serif — títulos y cifras
  largeTitle: { fontFamily: fonts.serifBold, fontSize: 34, lineHeight: 40, color: colors.text, letterSpacing: -0.4 },
  title: { fontFamily: fonts.serifBold, fontSize: 24, lineHeight: 30, color: colors.text, letterSpacing: -0.2 },
  amountHero: { fontFamily: fonts.serifBold, fontSize: 44, lineHeight: 52, color: colors.text, fontVariant: tabular, letterSpacing: -0.8 },
  amountLarge: { fontFamily: fonts.serifBold, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: tabular },
  amount: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 24, color: colors.text, fontVariant: tabular },

  // Sans — interfaz
  headline: { fontFamily: fonts.sansSemibold, fontSize: 16, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.text },
  callout: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.text },
  subhead: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted },
  subheadStrong: { fontFamily: fonts.sansSemibold, fontSize: 14, lineHeight: 20, color: colors.muted },
  footnote: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.muted },
  footnoteStrong: { fontFamily: fonts.sansSemibold, fontSize: 13, lineHeight: 18, color: colors.muted },
  caption: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, color: colors.muted },
  /** Encabezado de sección: versalitas espaciadas en dorado. */
  overline: {
    fontFamily: fonts.sansSemibold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.goldInk,
    textTransform: 'uppercase',
    letterSpacing: 1.4,
  },
  tabLabel: { fontFamily: fonts.sansSemibold, fontSize: 11, letterSpacing: 0.2 },
  chip: { fontFamily: fonts.sansSemibold, fontSize: 15, lineHeight: 20, color: colors.text },
  button: { fontFamily: fonts.sansSemibold, fontSize: 16, lineHeight: 20, letterSpacing: 0.2 },
  /** Texto dentro de los campos de entrada (números grandes y fáciles de leer). */
  input: { fontFamily: fonts.sansMedium, fontSize: 19, color: colors.text, fontVariant: tabular },
  /** Línea guía de puntos entre etiqueta y valor (renglón del libro). */
  leader: { fontFamily: fonts.sans, fontSize: 14, color: colors.rule, letterSpacing: 2 },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
