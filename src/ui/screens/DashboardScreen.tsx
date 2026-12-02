import { View } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import { useSession } from '../../viewmodels/SessionProvider';
import { useDashboardViewModel } from '../../viewmodels/useDashboardViewModel';
import { AppText, Banner, Button, Card, Divider, Icon, Label, Row, Screen, StatRow, StatusText } from '../components';
import { StateView } from '../components/StateView';
import type { IconName } from '../icons';
import { colors, spacing, type Tone, toneColors } from '../theme';

const ROLE_LABEL = { dueno: 'Dueño', bodega: 'Bodega', caja: 'Caja' } as const;

type SyncStatus = ReturnType<typeof useDashboardViewModel>['sync'];

export function DashboardScreen() {
  const vm = useDashboardViewModel();
  const { logout } = useSession();

  return (
    <Screen>
      <Row>
        <Icon name="store" color={colors.muted} size={16} />
        <AppText variant="subhead" style={{ flex: 1 }}>
          {vm.session.username} · {ROLE_LABEL[vm.session.role]}
          {vm.session.localOnly ? ' · solo este teléfono' : ''}
        </AppText>
        <AppText variant="subhead">{vm.today}</AppText>
      </Row>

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
            <Card style={{ gap: spacing.xs }}>
              {vm.canSeeMoney ? (
                <>
                  <Label>Venta de hoy</Label>
                  <AppText variant="amountHero" selectable>
                    {formatCordobas(d.summary.salesCents)}
                  </AppText>
                  <AppText variant="subhead">
                    {d.summary.saleCount} venta{d.summary.saleCount === 1 ? '' : 's'} · {formatPounds(d.summary.soldLb)}
                  </AppText>
                </>
              ) : (
                <>
                  <Label>Descargado hoy</Label>
                  <AppText variant="amountHero" selectable>
                    {formatPounds(d.summary.unloadedLb)}
                  </AppText>
                  <AppText variant="subhead">Caja confirmó {formatPounds(d.summary.receivedLb)}</AppText>
                </>
              )}
            </Card>

            {vm.canSeeMoney ? (
              <Card>
                <Label>Forma de pago</Label>
                <StatRow label="Efectivo" value={formatCordobas(d.summary.salesByMethod.efectivo)} />
                <StatRow label="Transferencia" value={formatCordobas(d.summary.salesByMethod.transferencia)} />
                <StatRow label="Crédito (fiado)" value={formatCordobas(d.summary.salesByMethod.credito)} />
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
                    <StatusText tone="muted" icon="lock">
                      Protegido con huella, rostro o PIN del teléfono.
                    </StatusText>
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
      <Row>
        <Icon name={ui.icon} color={toneColors[ui.tone].fg} size={18} />
        <AppText variant="headline" style={{ flex: 1, color: toneColors[ui.tone].fg }}>
          {ui.label}
        </AppText>
        <AppText variant="subhead" style={{ fontVariant: ['tabular-nums'] }}>
          {status.pending} pendiente{status.pending === 1 ? '' : 's'}
        </AppText>
      </Row>
      {status.lastSyncAt ? <AppText variant="footnote">Última: {new Date(status.lastSyncAt).toLocaleTimeString()}</AppText> : null}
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
