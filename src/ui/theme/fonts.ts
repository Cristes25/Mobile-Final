/**
 * Fuentes de la marca (empaquetadas en la app, no se descargan en tiempo de ejecución):
 *  - Fraunces: serif para cifras y títulos (estilo libro contable / estado de cuenta).
 *  - Inter: sans para el texto de la interfaz.
 * Solo se cargan los pesos que se usan. Licencia SIL Open Font License.
 */
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';

export const fontAssets = {
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
};

/** Nombres de familia: con fuentes estáticas se usa fontFamily (no fontWeight). */
export const fonts = {
  serif: 'Fraunces_500Medium',
  serifBold: 'Fraunces_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemibold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
} as const;
