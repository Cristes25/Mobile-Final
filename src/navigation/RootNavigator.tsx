/**
 * Grafo de navegación (ver docs/ARCHITECTURE.md):
 *
 *   Root ─┬─ (loading)   Splash
 *         ├─ (signedOut) Login
 *         └─ (signedIn)  Tabs ─┬─ Inicio
 *                              ├─ Bodega  ─ Movements → MovementForm | MovementDetail
 *                              ├─ Recibir ─ Receptions → ReceptionForm
 *                              ├─ Ventas  ─ Sales → SaleForm
 *                              ├─ Cierre  (biometría)
 *                              └─ Pedido  ─ Order (biometría) → Products → ProductForm
 *
 *   bodega: Inicio, Bodega · caja: Inicio, Recibir, Ventas
 *   dueño:  Inicio, Bodega, Ventas, Cierre, Pedido (revisa el libro y decide cuánto pedir)
 *
 * Las pestañas visibles dependen del rol. NO se configura `linking`: la app no
 * acepta deep links, así que no hay superficie de ataque por intents/URLs.
 */
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import type { Role } from '../domain/types';
import { useSession } from '../viewmodels/SessionProvider';
import { OwnerLockProvider } from '../viewmodels/OwnerLockProvider';
import { SyncProvider } from '../viewmodels/SyncProvider';
import { apiBaseUrl } from '../data/remote/apiClient';
import { LoadingView } from '../ui/components';
import { MovementDetailScreen, MovementFormScreen, MovementsScreen } from '../ui/screens/BodegaScreens';
import { ClosingScreen } from '../ui/screens/ClosingScreen';
import { DashboardScreen } from '../ui/screens/DashboardScreen';
import { LoginScreen } from '../ui/screens/LoginScreen';
import { OrderScreen } from '../ui/screens/PedidoScreen';
import { ProductFormScreen, ProductsScreen } from '../ui/screens/ProductosScreens';
import { ReceptionFormScreen, ReceptionsScreen } from '../ui/screens/RecepcionScreens';
import { SaleFormScreen, SalesScreen } from '../ui/screens/VentasScreens';
import { colors } from '../ui/theme';
import type { BodegaStackParams, PedidoStackParams, RecibirStackParams, TabParams, VentasStackParams } from './types';

const Tab = createBottomTabNavigator<TabParams>();
const BodegaStack = createNativeStackNavigator<BodegaStackParams>();
const VentasStack = createNativeStackNavigator<VentasStackParams>();
const RecibirStack = createNativeStackNavigator<RecibirStackParams>();
const PedidoStack = createNativeStackNavigator<PedidoStackParams>();

const stackOptions = {
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.text },
} as const;

function BodegaNavigator() {
  return (
    <BodegaStack.Navigator screenOptions={stackOptions}>
      <BodegaStack.Screen name="Movements" component={MovementsScreen} options={{ title: 'Bodega' }} />
      <BodegaStack.Screen name="MovementForm" component={MovementFormScreen} options={{ title: 'Nuevo movimiento' }} />
      <BodegaStack.Screen name="MovementDetail" component={MovementDetailScreen} options={{ title: 'Detalle' }} />
    </BodegaStack.Navigator>
  );
}

function VentasNavigator() {
  return (
    <VentasStack.Navigator screenOptions={stackOptions}>
      <VentasStack.Screen name="Sales" component={SalesScreen} options={{ title: 'Ventas' }} />
      <VentasStack.Screen name="SaleForm" component={SaleFormScreen} options={{ title: 'Nueva venta' }} />
    </VentasStack.Navigator>
  );
}

function RecibirNavigator() {
  return (
    <RecibirStack.Navigator screenOptions={stackOptions}>
      <RecibirStack.Screen name="Receptions" component={ReceptionsScreen} options={{ title: 'Recibir' }} />
      <RecibirStack.Screen name="ReceptionForm" component={ReceptionFormScreen} options={{ title: 'Confirmar recepción' }} />
    </RecibirStack.Navigator>
  );
}

function PedidoNavigator() {
  return (
    <PedidoStack.Navigator screenOptions={stackOptions}>
      <PedidoStack.Screen name="Order" component={OrderScreen} options={{ title: 'Pedido' }} />
      <PedidoStack.Screen name="Products" component={ProductsScreen} options={{ title: 'Productos y precios' }} />
      <PedidoStack.Screen name="ProductForm" component={ProductFormScreen} options={{ title: 'Corte' }} />
    </PedidoStack.Navigator>
  );
}

const TAB_ICONS: Record<keyof TabParams, string> = {
  Inicio: '🏠',
  Bodega: '❄️',
  Recibir: '📦',
  Ventas: '💵',
  Cierre: '📒',
  Pedido: '🚚',
};

const TABS_BY_ROLE: Record<Role, (keyof TabParams)[]> = {
  dueno: ['Inicio', 'Bodega', 'Ventas', 'Cierre', 'Pedido'],
  bodega: ['Inicio', 'Bodega'],
  caja: ['Inicio', 'Recibir', 'Ventas'],
};

function MainTabs({ role, localOnly }: { role: Role; localOnly: boolean }) {
  const allowed = new Set(TABS_BY_ROLE[role]);
  // Un solo teléfono para todo el negocio: también hace falta confirmar recepciones.
  if (localOnly) allowed.add('Recibir');
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: colors.primary,
        tabBarIcon: ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.6 }}>{TAB_ICONS[route.name]}</Text>,
        headerShown: route.name === 'Inicio' || route.name === 'Cierre',
        headerTintColor: colors.primary,
        // Los formularios a medio llenar se conservan al cambiar de pestaña.
        lazy: true,
      })}
    >
      <Tab.Screen name="Inicio" component={DashboardScreen} />
      {allowed.has('Bodega') ? <Tab.Screen name="Bodega" component={BodegaNavigator} /> : null}
      {allowed.has('Recibir') ? <Tab.Screen name="Recibir" component={RecibirNavigator} /> : null}
      {allowed.has('Ventas') ? <Tab.Screen name="Ventas" component={VentasNavigator} /> : null}
      {allowed.has('Cierre') ? <Tab.Screen name="Cierre" component={ClosingScreen} options={{ title: 'Cierre del día' }} /> : null}
      {allowed.has('Pedido') ? <Tab.Screen name="Pedido" component={PedidoNavigator} /> : null}
    </Tab.Navigator>
  );
}

const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.bg } };

export function RootNavigator() {
  const { state } = useSession();

  if (state.status === 'loading') return <LoadingView message="Abriendo…" />;

  return (
    <NavigationContainer theme={navTheme}>
      {state.status === 'signedOut' ? (
        <LoginScreen />
      ) : (
        // key = usuario: al cambiar de sesión se desmonta TODO (providers, timers, listeners).
        <SyncProvider key={state.session.username} enabled={!state.session.localOnly && apiBaseUrl() !== null}>
          <OwnerLockProvider>
            <MainTabs role={state.session.role} localOnly={state.session.localOnly} />
          </OwnerLockProvider>
        </SyncProvider>
      )}
    </NavigationContainer>
  );
}
