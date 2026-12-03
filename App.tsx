import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootNavigator } from './src/navigation/RootNavigator';
import { fontAssets } from './src/ui/theme';
import { SessionProvider } from './src/viewmodels/SessionProvider';

export default function App() {
  // Fuentes empaquetadas en la app (sin red). Si fallaran, se sigue con las del sistema.
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) return null; // la pantalla de inicio nativa sigue visible

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
