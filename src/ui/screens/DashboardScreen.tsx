import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { View } from 'react-native';

import { capitalize, formatCordobas, formatLongDate, formatPounds, formatTime } from '../../domain/money';
import { useSession } from '../../viewmodels/SessionProvider';
import type { InicioStackParams } from '../../navigation/types';
import { useDashboardViewModel } from '../../viewmodels/useDashboardViewModel';
import { AppText, Banner, Button, Card, Divider, HeroCard, HeroStat, Icon, IconBadge, Label, Row, Screen, StatRow, StatusText } from '../components';
import { StateView } from '../components/StateView';
import type { IconName } from '../icons';
import { colors, spacing, type Tone, toneColors } from '../theme';

const ROLE_LABEL = { dueno: 'Dueño', bodega: 'Bodega', caja: 'Caja' } as const;


type SyncStatus = ReturnType<typeof useDashboardViewModel>['sync'];

type Props = NativeStackScreenProps<InicioStackParams, 'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  const vm = useDashboardViewModel();
  const { logout } = useSession();
  const title = `${vm.greeting}, ${vm.session.username}`;
  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  return (
    <Screen>
      <View>
        <AppText variant="subhead">
          {capitalize(formatLongDate(vm.today))} · {ROLE_LABEL[vm.session.role]}
          {vm.session.localOnly ? ' · solo este teléfono' : ''}
        </AppText>
      </View>

      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            {d.closed ? <Banner tone="success">El día de hoy ya fue cerrado.</Banner> : null}
            {d.summary.pendingReceptions > 0 && vm.session.role !== 'bodega' ? (
              <Banner tone="warning">
                Hay {d.summary.pendingReceptions} salida{d.summary.pendingReceptions === 1 ? '' : 's'} de bodega sin confirmar en caja.
              </Banner>
            ) : null}
            {d.productCount === 0 ? (
              <Banner tone="info">Primero el dueño agrega los cortes en Pedido → “Productos y precios”.</Banner>
            ) : null}

            {/* Cifra principal: lo primero que se mira al abrir la app. */}
            {vm.canSeeMoney ? (
              <HeroCard
                label="Venta de hoy"
                value={formatCordobas(d.summary.salesCents)}
                caption={`${d.summary.saleCount} venta${d.summary.saleCount === 1 ? '' : 's'} · ${formatPounds(d.summary.soldLb)}`}
              >
                <Row style={{ gap: spacing.lg }}>
                  <HeroStat label="Efectivo" value={formatCordobas(d.summary.salesByMethod.efectivo)} />
                  <HeroStat label="Transferencia" value={formatCordobas(d.summary.salesByMethod.transferencia)} />
                </Row>
              </HeroCard>
            ) : (
              <HeroCard
                label="Descargado hoy"
                value={formatPounds(d.summary.unloadedLb)}
                caption={`Caja confirmó ${formatPounds(d.summary.receivedLb)}`}
              />
            )}

            {vm.canSeeMoney && d.summary.salesByMethod.credito > 0 ? (
              <Card>
                <Label>Fiado</Label>
                <StatRow label="Crédito por cobrar hoy" value={formatCordobas(d.summary.salesByMethod.credito)} tone="warning" />
              </Card>
            ) : null}

            {vm.canSeeProfit ? (
              <Card>
                <Label>Costo y ganancia</Label>
                {vm.profitUnlocked ? (
                  <>
                    <StatRow label="Costo de lo vendido" value={formatCordobas(d.summary.costOfSalesCents)} />
                    <StatRow
                      label="Ganancia bruta"
                      value={formatCordobas(d.summary.profitCents)}
                      strong
                      tone={d.summary.profitCents >= 0 ? 'success' : 'danger'}
                    />
                    <StatRow label="Margen" value={d.summary.marginPct === null ? '—' : `${d.summary.marginPct}%`} />
                  </>
                ) : (
                  <>
                    <Row style={{ gap: spacing.md }}>
                      <IconBadge name="lock" tone="gold" />
                      <AppText variant="subhead" style={{ flex: 1 }}>
                        Protegido con huella, rostro o el PIN del teléfono.
                      </AppText>
                    </Row>
                    {vm.unlockError ? <Banner tone="danger">{vm.unlockError}</Banner> : null}
                    <Button title="Ver ganancia" icon="unlock" variant="secondary" onPress={() => void vm.unlockProfit()} />
                  </>
                )}
              </Card>
            ) : null}

            <Card>
              <Label>Cuarto frío → mostrador</Label>
              <StatRow label="Bodega descargó" value={formatPounds(d.summary.unloadedLb)} />
              <StatRow label="Caja confirmó" value={formatPounds(d.summary.receivedLb)} />
              {d.summary.transferShortLb > 0 ? (
                <StatRow label="Faltante bodega → caja" value={formatPounds(d.summary.transferShortLb)} tone="danger" />
              ) : null}
              <StatRow label="Vendido" value={formatPounds(d.summary.soldLb)} />
              <StatRow
                label="Sobrante / merma"
                value={formatPounds(d.summary.leftoverLb)}
                tone={d.summary.leftoverLb > 0 ? 'warning' : undefined}
              />
            </Card>

            <Card>
              <Label>Existencia en cuartos fríos</Label>
              {d.stock.length === 0 ? <AppText variant="subhead">Sin productos.</AppText> : null}
              {d.stock.map((s, i) => (
                <View key={s.productId} style={{ gap: spacing.sm }}>
                  {i > 0 ? <Divider /> : null}
                  <StatRow label={s.productName} value={formatPounds(s.coldRoomLb)} tone={s.coldRoomLb < 0 ? 'danger' : undefined} />
                </View>
              ))}
            </Card>

            <Card>
              <Label>Protección de datos</Label>
              <StatusText tone="success" icon="success">
                Registros cifrados (AES-256-GCM)
              </StatusText>
              <StatusText tone={d.protection.fileEncryption ? 'success' : 'warning'} icon={d.protection.fileEncryption ? 'success' : 'info'}>
                {d.protection.fileEncryption ? 'Archivo cifrado (SQLCipher)' : 'Archivo sin SQLCipher (Expo Go)'}
              </StatusText>
              <AppText variant="footnote">Llaves guardadas en el Keychain / KeyStore del teléfono.</AppText>
            </Card>
          </>
        )}
      </StateView>

      <SyncCard status={vm.sync} onSync={vm.syncNow} onRelogin={logout} />

      <Button title="Cerrar sesión" icon="logout" variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

const SYNC_UI: Record<Exclude<SyncStatus['phase'], 'disabled'>, { label: string; tone: Tone; icon: IconName }> = {
  idle: { label: 'Al día', tone: 'success', icon: 'success' },
  syncing: { label: 'Sincronizando…', tone: 'info', icon: 'sync' },
  offline: { label: 'Sin conexión', tone: 'warning', icon: 'offline' },
  error: { label: 'Error al sincronizar', tone: 'danger', icon: 'danger' },
  unauthorized: { label: 'Sesión vencida', tone: 'danger', icon: 'lock' },
};

function SyncCard({ status, onSync, onRelogin }: { status: SyncStatus; onSync: () => void; onRelogin: () => void }) {
  if (status.phase === 'disabled') {
    return (
      <Card>
        <Label>Sincronización</Label>
        <AppText variant="subhead">Modo solo este teléfono: los datos no salen del dispositivo.</AppText>
      </Card>
    );
  }
  const ui = SYNC_UI[status.phase];
  return (
    <Card>
      <Label>Sincronización</Label>
      <Row style={{ gap: spacing.md }}>
        <IconBadge name={ui.icon} tone={ui.tone} size={32} />
        <AppText variant="headline" style={{ flex: 1, color: toneColors[ui.tone].fg }}>
          {ui.label}
        </AppText>
        <AppText variant="subhead" style={{ fontVariant: ['tabular-nums'] }}>
          {status.pending} pendiente{status.pending === 1 ? '' : 's'}
        </AppText>
      </Row>
      {status.lastSyncAt ? <AppText variant="footnote">Última sincronización: {formatTime(status.lastSyncAt)}</AppText> : null}
      {status.message ? (
        <AppText variant="footnote" selectable>
          {status.message}
        </AppText>
      ) : null}
      {status.phase === 'unauthorized' ? (
        <Button title="Iniciar sesión de nuevo" onPress={onRelogin} />
      ) : (
        <Button title="Sincronizar ahora" icon="sync" variant="secondary" onPress={onSync} loading={status.phase === 'syncing'} />
      )}
    </Card>
  );
}
