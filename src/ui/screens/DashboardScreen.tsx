import { Text } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import type { SyncStatus } from '../../data/sync/syncManager';
import { useSession } from '../../viewmodels/SessionProvider';
import { useDashboardViewModel } from '../../viewmodels/useDashboardViewModel';
import { Banner, Button, Card, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { StateView } from '../components/StateView';
import { colors } from '../theme';

const ROLE_LABEL = { dueno: 'Dueño', bodega: 'Bodega', caja: 'Caja' } as const;

export function DashboardScreen() {
  const vm = useDashboardViewModel();
  const { logout } = useSession();

  return (
    <Screen>
      <Title>Hoy {vm.today}</Title>
      <Muted>
        {vm.session.username} · {ROLE_LABEL[vm.session.role]}
        {vm.session.localOnly ? ' · solo este teléfono' : ''}
      </Muted>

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

            <Card>
              <Label>Cuarto frío → mostrador</Label>
              <StatRow label="Libras descargadas hoy" value={formatPounds(d.summary.unloadedLb)} />
              <StatRow label="Confirmadas por caja" value={formatPounds(d.summary.receivedLb)} />
              {d.summary.transferShortLb > 0 ? (
                <StatRow label="Faltante bodega → caja" value={formatPounds(d.summary.transferShortLb)} tone="danger" />
              ) : null}
              <StatRow label="Libras vendidas hoy" value={formatPounds(d.summary.soldLb)} />
              <StatRow
                label="Diferencia (sobrante / merma)"
                value={formatPounds(d.summary.leftoverLb)}
                tone={d.summary.leftoverLb > 0 ? 'warning' : undefined}
              />
            </Card>

            {vm.canSeeMoney ? (
              <Card>
                <Label>Ventas de hoy</Label>
                <StatRow label="Total vendido" value={formatCordobas(d.summary.salesCents)} strong />
                <StatRow label="Efectivo" value={formatCordobas(d.summary.salesByMethod.efectivo)} />
                <StatRow label="Transferencia" value={formatCordobas(d.summary.salesByMethod.transferencia)} />
                <StatRow label="Crédito" value={formatCordobas(d.summary.salesByMethod.credito)} />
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
                    <Muted>Protegido con huella o rostro.</Muted>
                    {vm.unlockError ? <Banner tone="danger">{vm.unlockError}</Banner> : null}
                    <Button title="Ver ganancia" variant="secondary" onPress={() => void vm.unlockProfit()} />
                  </>
                )}
              </Card>
            ) : null}

            <Card>
              <Label>Protección de datos</Label>
              <StatRow label="Registros cifrados (AES-256-GCM)" value="✓ Activo" tone="success" />
              <StatRow
                label="Archivo cifrado (SQLCipher)"
                value={d.protection.fileEncryption ? '✓ Activo' : '— Expo Go'}
                tone={d.protection.fileEncryption ? 'success' : 'warning'}
              />
              <Muted>Llaves guardadas en el Keychain / KeyStore del teléfono.</Muted>
            </Card>

            <Card>
              <Label>Existencia en cuartos fríos</Label>
              {d.stock.length === 0 ? <Muted>Sin productos.</Muted> : null}
              {d.stock.map((s) => (
                <StatRow
                  key={s.productId}
                  label={s.productName}
                  value={formatPounds(s.coldRoomLb)}
                  tone={s.coldRoomLb < 0 ? 'danger' : undefined}
                />
              ))}
            </Card>
          </>
        )}
      </StateView>

      <SyncCard status={vm.sync} onSync={vm.syncNow} onRelogin={logout} />

      <Button title="Cerrar sesión" variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

function SyncCard({ status, onSync, onRelogin }: { status: SyncStatus; onSync: () => void; onRelogin: () => void }) {
  if (status.phase === 'disabled') {
    return (
      <Card>
        <Label>Sincronización</Label>
        <Muted>Modo solo este teléfono: los datos no salen del dispositivo.</Muted>
      </Card>
    );
  }
  const label = {
    idle: 'Al día',
    syncing: 'Sincronizando…',
    offline: 'Sin conexión',
    error: 'Error al sincronizar',
    unauthorized: 'Sesión vencida',
    disabled: '',
  }[status.phase];
  const color =
    status.phase === 'idle' ? colors.success : status.phase === 'syncing' ? colors.info : status.phase === 'offline' ? colors.warning : colors.danger;
  return (
    <Card>
      <Label>Sincronización</Label>
      <Row>
        <Text style={{ color, fontWeight: '700', fontSize: 16, flex: 1 }}>● {label}</Text>
        <Muted>{status.pending} pendiente{status.pending === 1 ? '' : 's'}</Muted>
      </Row>
      {status.lastSyncAt ? <Muted>Última: {new Date(status.lastSyncAt).toLocaleTimeString()}</Muted> : null}
      {status.message ? <Muted>{status.message}</Muted> : null}
      {status.phase === 'unauthorized' ? (
        <Button title="Iniciar sesión de nuevo" onPress={onRelogin} />
      ) : (
        <Button title="Sincronizar ahora" variant="secondary" onPress={onSync} loading={status.phase === 'syncing'} />
      )}
    </Card>
  );
}
