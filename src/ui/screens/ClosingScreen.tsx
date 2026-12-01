import { Text, View } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import { useClosingViewModel } from '../../viewmodels/useClosingViewModel';
import { Banner, Button, Card, Field, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { StateView } from '../components/StateView';
import { colors, spacing } from '../theme';

export function ClosingScreen() {
  const vm = useClosingViewModel();

  if (vm.locked) {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, justifyContent: 'center', gap: spacing.md }}>
          <Text style={{ fontSize: 48, textAlign: 'center' }} accessibilityElementsHidden>
            🔒
          </Text>
          <Title>Cierre del día</Title>
          <Muted>Los costos y las ganancias están protegidos. Usa tu huella, tu rostro o el PIN del teléfono.</Muted>
          {vm.unlockError ? <Banner tone="danger">{vm.unlockError}</Banner> : null}
          <Button title="Desbloquear" onPress={() => void vm.unlock()} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Row>
        <Button title="◀" variant="ghost" onPress={vm.previousDay} accessibilityHint="Día anterior" />
        <Text style={{ fontSize: 20, fontWeight: '800', flexGrow: 3, textAlign: 'center' }}>{vm.date}</Text>
        <Button title="▶" variant="ghost" onPress={vm.nextDay} disabled={vm.isToday} accessibilityHint="Día siguiente" />
      </Row>

      <StateView state={vm.state}>
        {({ live, closing }) => {
          const s = closing?.summary ?? live;
          const changedSinceClose =
            closing !== null && (live.saleCount !== closing.summary.saleCount || live.movementCount !== closing.summary.movementCount);
          return (
            <>
              {closing ? (
                <Banner tone="success">
                  Cerrado por {closing.closedBy} a las {new Date(closing.closedAt).toLocaleTimeString()}. Efectivo contado:{' '}
                  {formatCordobas(closing.cashCountedCents)} (diferencia{' '}
                  {formatCordobas(closing.cashCountedCents - closing.summary.salesByMethod.efectivo)}).
                </Banner>
              ) : null}
              {changedSinceClose ? (
                <Banner tone="warning">Hubo movimientos después del cierre. Puedes volver a cerrar para actualizarlo.</Banner>
              ) : null}

              <Card>
                <Label>Resumen</Label>
                <StatRow label="Venta" value={formatCordobas(s.salesCents)} strong />
                <StatRow label="Costo de lo vendido" value={formatCordobas(s.costOfSalesCents)} />
                <StatRow
                  label="Ganancia bruta"
                  value={formatCordobas(s.profitCents)}
                  strong
                  tone={s.profitCents >= 0 ? 'success' : 'danger'}
                />
                <StatRow label="Margen" value={s.marginPct === null ? '—' : `${s.marginPct}%`} />
              </Card>

              <Card>
                <Label>Cuarto frío</Label>
                <StatRow label="Compras recibidas (costo)" value={formatCordobas(s.receivedCostCents)} />
                <StatRow label="Descargado a mostrador" value={`${formatPounds(s.unloadedLb)} · ${formatCordobas(s.unloadedCostCents)}`} />
                <StatRow label="Vendido" value={formatPounds(s.soldLb)} />
                <StatRow
                  label="Sobrante / merma"
                  value={`${formatPounds(s.leftoverLb)} · ${formatCordobas(s.leftoverCostCents)}`}
                  tone={s.leftoverLb > 0 ? 'warning' : undefined}
                />
              </Card>

              <Card>
                <Label>Por producto</Label>
                {s.products.length === 0 ? <Muted>Sin movimientos ni ventas este día.</Muted> : null}
                {s.products.map((p) => (
                  <View key={p.productId} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                    <Text style={{ fontWeight: '700', fontSize: 16 }}>{p.productName}</Text>
                    <Muted>
                      Descargado {formatPounds(p.unloadedLb)} · vendido {formatPounds(p.soldLb)} · diferencia{' '}
                      {formatPounds(p.differenceLb)}
                    </Muted>
                    <StatRow label="Venta / ganancia" value={`${formatCordobas(p.salesCents)} / ${formatCordobas(p.profitCents)}`} />
                  </View>
                ))}
              </Card>

              <Card>
                <Label>Caja</Label>
                <StatRow label="Ventas en efectivo (esperado)" value={formatCordobas(s.salesByMethod.efectivo)} />
                <StatRow label="Transferencias" value={formatCordobas(s.salesByMethod.transferencia)} />
                <StatRow label="Crédito (fiado)" value={formatCordobas(s.salesByMethod.credito)} />
                <Field
                  label="Efectivo contado en caja (C$)"
                  value={vm.cashCounted}
                  onChangeText={vm.setCashCounted}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                />
                {vm.cashDiff !== null ? (
                  <StatRow
                    label={vm.cashDiff < 0 ? 'Falta en caja' : vm.cashDiff > 0 ? 'Sobra en caja' : 'Caja cuadrada'}
                    value={formatCordobas(vm.cashDiff)}
                    strong
                    tone={vm.cashDiff === 0 ? 'success' : vm.cashDiff < 0 ? 'danger' : 'warning'}
                  />
                ) : null}
                <Field label="Notas (opcional)" value={vm.notes} onChangeText={vm.setNotes} multiline maxLength={1000} />
                {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
                {vm.submit.status === 'saved' ? <Banner tone="success">{vm.submit.message}</Banner> : null}
                <Button
                  title={closing ? 'Volver a cerrar el día' : 'Cerrar el día'}
                  onPress={() => void vm.closeDay()}
                  loading={vm.submit.status === 'saving'}
                />
              </Card>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
