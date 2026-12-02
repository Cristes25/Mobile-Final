import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TextInput, View } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import type { PedidoStackParams } from '../../navigation/types';
import { useOrderViewModel } from '../../viewmodels/useOrderViewModel';
import { AppText, Banner, Button, Card, Divider, EmptyView, Field, Label, Row, Screen } from '../components';
import { LockedView } from '../components/LockedView';
import { StateView } from '../components/StateView';
import { colors, radius, spacing, touchTarget, type } from '../theme';

const ORDER_INPUT_WIDTH = 96; // ancho fijo para que las libras queden en columna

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
      <Button title="Productos y precios" icon="product" variant="ghost" onPress={() => navigation.navigate('Products')} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {() =>
          !vm.suggestion || vm.lines.length === 0 ? (
            <EmptyView icon="product" title="Sin productos" message="Agrega tus cortes en “Productos y precios”." />
          ) : (
            <>
              <Card>
                <AppText variant="subhead">
                  Promedio de venta del {vm.suggestion.fromDate} al {vm.suggestion.toDate} ({vm.suggestion.settings.lookbackDays}{' '}
                  días), menos lo que queda en el cuarto frío.
                </AppText>
                {vm.suggestion.daysWithData < 3 ? (
                  <Banner tone="info">
                    Solo hay ventas de {vm.suggestion.daysWithData} día(s). La sugerencia mejora con más días de uso.
                  </Banner>
                ) : null}
                <Row style={{ alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="El pedido debe durar (días)"
                      value={vm.coverDays}
                      onChangeText={vm.setCoverDays}
                      keyboardType="number-pad"
                      maxLength={2}
                    />
                  </View>
                  <Button title="Recalcular" icon="sync" variant="secondary" onPress={() => void vm.saveCoverDays()} style={{ flexGrow: 0 }} />
                </Row>
              </Card>

              <Card>
                <Row>
                  <AppText variant="overline" style={{ flex: 1 }}>
                    Corte
                  </AppText>
                  <AppText variant="overline" style={{ width: ORDER_INPUT_WIDTH, textAlign: 'right' }}>
                    Pedir (lb)
                  </AppText>
                </Row>
                {vm.lines.map((l) => (
                  <View key={l.productId} style={{ gap: spacing.sm }}>
                    <Divider />
                    <Row>
                      <View style={{ flex: 1, gap: spacing.xxs }}>
                        <AppText variant="headline">{l.productName}</AppText>
                        <AppText variant="footnote">
                          Vende {formatPounds(l.avgDailyLb)}/día · hay {formatPounds(l.coldRoomLb)}
                        </AppText>
                        <AppText variant="footnote" style={l.adjusted ? { color: colors.info } : undefined}>
                          {l.adjusted ? `Ajustado (sugerido ${l.suggestedLb} lb)` : 'Sugerido'}
                          {l.orderLb > 0 ? ` · ≈ ${formatCordobas(l.orderCostCents)}` : ''}
                        </AppText>
                      </View>
                      <TextInput
                        value={l.orderText}
                        onChangeText={(t) => vm.setLine(l.productId, t)}
                        keyboardType="decimal-pad"
                        selectTextOnFocus
                        accessibilityLabel={`Libras a pedir de ${l.productName}`}
                        style={[
                          type.amountLarge,
                          {
                            width: ORDER_INPUT_WIDTH,
                            minHeight: touchTarget,
                            borderWidth: 1,
                            borderColor: l.adjusted ? colors.info : colors.border,
                            borderRadius: radius.md,
                            borderCurve: 'continuous',
                            textAlign: 'right',
                            paddingHorizontal: spacing.sm,
                            backgroundColor: colors.input,
                          },
                        ]}
                      />
                    </Row>
                  </View>
                ))}
              </Card>

              <Card>
                <Label>Total a pedir</Label>
                <AppText variant="amountHero" selectable>
                  {formatPounds(vm.totalLb)}
                </AppText>
                <AppText variant="subhead">Costo estimado {formatCordobas(vm.totalCostCents)}</AppText>
                <Divider />
                <Field
                  label="Nota de entrega (opcional)"
                  value={vm.deliveryNote}
                  onChangeText={vm.setDeliveryNote}
                  placeholder="ej. para el jueves en la mañana"
                  maxLength={120}
                />
                <AppText variant="footnote">El mensaje lleva solo cortes y libras, sin precios ni costos.</AppText>
                {vm.message ? <Banner tone="warning">{vm.message}</Banner> : null}
                <Button title="Compartir pedido" icon="share" onPress={() => void vm.share()} />
                <Button title="Volver a la sugerencia" variant="ghost" onPress={vm.resetLines} />
              </Card>
            </>
          )
        }
      </StateView>
    </Screen>
  );
}
