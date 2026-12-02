/**
 * Paleta de la marca. La app es solo modo claro (app.json → userInterfaceStyle: "light"):
 * se usa en mostradores con mucha luz. Por eso los colores son valores fijos, que además
 * se pueden usar dentro de estilos de Reanimated (los PlatformColor no).
 */
export const colors = {
  // Marca
  primary: '#9B1C1C', // rojo carnicería
  primaryPressed: '#7A1414',
  primarySoft: '#FBEAEA',
  onPrimary: '#FFFFFF', // texto sobre el rojo

  // Superficies
  bg: '#F6F4F1',
  card: '#FFFFFF',
  input: '#FFFFFF',
  inputDisabled: '#F1EEEA',

  // Texto
  text: '#1F1A17',
  muted: '#6B625C',
  placeholder: '#9C938C',

  // Líneas
  border: '#E5DFD9',
  separator: '#EEE9E4',

  // Estado (texto oscuro sobre fondo suave → contraste AA)
  success: '#1E7B4A',
  successSoft: '#E4F4EA',
  warning: '#8A5200',
  warningSoft: '#FFF3D6',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  info: '#1D4E89',
  infoSoft: '#E6EEF8',
} as const;

export type Tone = 'success' | 'warning' | 'danger' | 'info';

export const toneColors: Record<Tone, { fg: string; bg: string }> = {
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
};
