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

import type { Role } from '../domain/types';
import { useSession } from '../viewmodels/SessionProvider';
import { OwnerLockProvider } from '../viewmodels/OwnerLockProvider';
import { SyncProvider } from '../viewmodels/SyncProvider';
import { apiBaseUrl } from '../data/remote/apiClient';
import { Icon, LoadingView } from '../ui/components';
import type { IconName } from '../ui/icons';
import { MovementDetailScreen, MovementFormScreen, MovementsScreen } from '../ui/screens/BodegaScreens';
import { ClosingScreen } from '../ui/screens/ClosingScreen';
import { DashboardScreen } from '../ui/screens/DashboardScreen';
import { LoginScreen } from '../ui/screens/LoginScreen';
import { OrderScreen } from '../ui/screens/PedidoScreen';
import { ProductFormScreen, ProductsScreen } from '../ui/screens/ProductosScreens';
import { ReceptionFormScreen, ReceptionsScreen } from '../ui/screens/RecepcionScreens';
import { SaleFormScreen, SalesScreen } from '../ui/screens/VentasScreens';
import { colors, fonts, type } from '../ui/theme';
import type {
  BodegaStackParams,
  CierreStackParams,
  InicioStackParams,
  PedidoStackParams,
  RecibirStackParams,
  TabParams,
  VentasStackParams,
} from './types';

const Tab = createBottomTabNavigator<TabParams>();
const BodegaStack = createNativeStackNavigator<BodegaStackParams>();
const VentasStack = createNativeStackNavigator<VentasStackParams>();
const RecibirStack = createNativeStackNavigator<RecibirStackParams>();
const PedidoStack = createNativeStackNavigator<PedidoStackParams>();
const InicioStack = createNativeStackNavigator<InicioStackParams>();
const CierreStack = createNativeStackNavigator<CierreStackParams>();

/** Header nativo, con el fondo de la app y sin línea divisoria. */
const stackOptions = {
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.text, fontFamily: fonts.serifBold },
  headerLargeTitleStyle: { color: colors.text, fontFamily: fonts.serifBold },
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.bg },
} as const;

/** Pantallas raíz de cada pestaña: título grande nativo de iOS (se encoge al hacer scroll). */
const rootOptions = (title: string) => ({ title, headerLargeTitleEnabled: true });

function InicioNavigator() {
  return (
    <InicioStack.Navigator screenOptions={stackOptions}>
      <InicioStack.Screen name="Dashboard" component={DashboardScreen} options={rootOptions('Hoy')} />
    </InicioStack.Navigator>
  );
}

function CierreNavigator() {
  return (
    <CierreStack.Navigator screenOptions={stackOptions}>
      <CierreStack.Screen name="Closing" component={ClosingScreen} options={rootOptions('Cierre del día')} />
    </CierreStack.Navigator>
  );
}

function BodegaNavigator() {
  return (
    <BodegaStack.Navigator screenOptions={stackOptions}>
      <BodegaStack.Screen name="Movements" component={MovementsScreen} options={rootOptions('Bodega')} />
      <BodegaStack.Screen
        name="MovementForm"
        component={MovementFormScreen}
        options={({ route }) => ({ title: route.params.kind === 'salida' ? 'Salida a mostrador' : 'Entrada al cuarto frío' })}
      />
      <BodegaStack.Screen name="MovementDetail" component={MovementDetailScreen} options={{ title: 'Detalle' }} />
    </BodegaStack.Navigator>
  );
}

function VentasNavigator() {
  return (
    <VentasStack.Navigator screenOptions={stackOptions}>
      <VentasStack.Screen name="Sales" component={SalesScreen} options={rootOptions('Ventas')} />
      <VentasStack.Screen name="SaleForm" component={SaleFormScreen} options={{ title: 'Nueva venta' }} />
    </VentasStack.Navigator>
  );
}

function RecibirNavigator() {
  return (
    <RecibirStack.Navigator screenOptions={stackOptions}>
      <RecibirStack.Screen name="Receptions" component={ReceptionsScreen} options={rootOptions('Recibir de bodega')} />
      <RecibirStack.Screen name="ReceptionForm" component={ReceptionFormScreen} options={{ title: 'Confirmar recepción' }} />
    </RecibirStack.Navigator>
  );
}

function PedidoNavigator() {
  return (
    <PedidoStack.Navigator screenOptions={stackOptions}>
      <PedidoStack.Screen name="Order" component={OrderScreen} options={rootOptions('Pedido a mataderos')} />
      <PedidoStack.Screen name="Products" component={ProductsScreen} options={{ title: 'Productos y precios' }} />
      <PedidoStack.Screen name="ProductForm" component={ProductFormScreen} options={{ title: 'Corte' }} />
    </PedidoStack.Navigator>
  );
}

const TAB_ICONS: Record<keyof TabParams, IconName> = {
  Inicio: 'home',
  Bodega: 'coldRoom',
  Recibir: 'receive',
  Ventas: 'sale',
  Cierre: 'closing',
  Pedido: 'order',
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
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: ({ color }) => <Icon name={TAB_ICONS[route.name]} color={color as string} size={22} />,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.rule },
        tabBarLabelStyle: type.tabLabel,
        // Cada pestaña tiene su propio stack nativo con header.
        headerShown: false,
        // Las pestañas son pares: cambiar entre ellas NO se anima.
        animation: 'none',
        // Los formularios a medio llenar se conservan al cambiar de pestaña.
        lazy: true,
      })}
    >
      <Tab.Screen name="Inicio" component={InicioNavigator} />
      {allowed.has('Bodega') ? <Tab.Screen name="Bodega" component={BodegaNavigator} /> : null}
      {allowed.has('Recibir') ? <Tab.Screen name="Recibir" component={RecibirNavigator} /> : null}
      {allowed.has('Ventas') ? <Tab.Screen name="Ventas" component={VentasNavigator} /> : null}
      {allowed.has('Cierre') ? <Tab.Screen name="Cierre" component={CierreNavigator} /> : null}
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
