import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Text, TextInput, View } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import type { PedidoStackParams } from '../../navigation/types';
import { useOrderViewModel } from '../../viewmodels/useOrderViewModel';
import { Banner, Button, Card, EmptyView, Field, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { LockedView } from '../components/LockedView';
import { StateView } from '../components/StateView';
import { colors, spacing } from '../theme';

type Props = NativeStackScreenProps<PedidoStackParams, 'Order'>;

/** Dueño: cuánto pedir a los mataderos. */
export function OrderScreen({ navigation }: Props) {
  const vm = useOrderViewModel();

  if (vm.locked) {
    return (
      <LockedView
        title="Pedido a mataderos"
        message="El pedido muestra costos. Usa tu huella, tu rostro o el PIN del teléfono."
        error={vm.unlockError}
        onUnlock={() => void vm.unlock()}
      />
    );
  }

  return (
    <Screen>
      <Title>Pedido a mataderos</Title>
      <Button title="Productos y precios" variant="ghost" onPress={() => navigation.navigate('Products')} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {() =>
          !vm.suggestion || vm.lines.length === 0 ? (
            <EmptyView title="Sin productos" message="Agrega tus cortes en “Productos y precios”." />
          ) : (
            <>
              <Card>
                <Muted>
                  Promedio de venta del {vm.suggestion.fromDate} al {vm.suggestion.toDate} (
                  {vm.suggestion.settings.lookbackDays} días), menos lo que queda en el cuarto frío.
                </Muted>
                {vm.suggestion.daysWithData < 3 ? (
                  <Banner tone="info">
                    Solo hay ventas de {vm.suggestion.daysWithData} día(s). La sugerencia mejora con más días de uso.
                  </Banner>
                ) : null}
                <Row>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="El pedido debe durar (días)"
                      value={vm.coverDays}
                      onChangeText={vm.setCoverDays}
                      keyboardType="number-pad"
                      maxLength={2}
                    />
                  </View>
                  <Button title="Recalcular" variant="secondary" onPress={() => void vm.saveCoverDays()} />
                </Row>
              </Card>

              <Card>
                <Row>
                  <Text style={{ flex: 1, fontWeight: '700', color: colors.muted }}>Corte</Text>
                  <Text style={{ width: 90, fontWeight: '700', color: colors.muted, textAlign: 'right' }}>Pedir (lb)</Text>
                </Row>
                {vm.lines.map((l) => (
                  <View
                    key={l.productId}
                    style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: 2 }}
                  >
                    <Row>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700' }}>{l.productName}</Text>
                        <Muted>
                          Vende {formatPounds(l.avgDailyLb)}/día · hay {formatPounds(l.coldRoomLb)} · sugerido {l.suggestedLb} lb
                        </Muted>
                      </View>
                      <TextInput
                        value={l.orderText}
                        onChangeText={(t) => vm.setLine(l.productId, t)}
                        keyboardType="decimal-pad"
                        accessibilityLabel={`Libras a pedir de ${l.productName}`}
                        style={{
                          width: 90,
                          minHeight: 44,
                          borderWidth: 1,
                          borderColor: l.adjusted ? colors.info : colors.border,
                          borderRadius: 8,
                          textAlign: 'right',
                          paddingHorizontal: spacing.sm,
                          fontSize: 18,
                          fontWeight: '700',
                          backgroundColor: '#fff',
                        }}
                      />
                    </Row>
                    {l.orderLb > 0 ? <Muted>≈ {formatCordobas(l.orderCostCents)}</Muted> : null}
                  </View>
                ))}
              </Card>

              <Card>
                <StatRow label="Total a pedir" value={formatPounds(vm.totalLb)} strong />
                <StatRow label="Costo estimado" value={formatCordobas(vm.totalCostCents)} />
                <Label>Enviar al matadero</Label>
                <Field
                  label="Nota de entrega (opcional)"
                  value={vm.deliveryNote}
                  onChangeText={vm.setDeliveryNote}
                  placeholder="ej. para el jueves en la mañana"
                  maxLength={120}
                />
                <Muted>El mensaje lleva solo cortes y libras, sin precios ni costos.</Muted>
                {vm.message ? <Banner tone="warning">{vm.message}</Banner> : null}
                <Row>
                  <Button title="Volver a la sugerencia" variant="ghost" onPress={vm.resetLines} />
                  <Button title="Compartir pedido" onPress={() => void vm.share()} />
                </Row>
              </Card>
            </>
          )
        }
      </StateView>
    </Screen>
  );
}
