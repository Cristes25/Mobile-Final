import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image, Pressable, Text, View } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import type { BodegaStackParams } from '../../navigation/types';
import { COLD_ROOMS, useMovementDetailViewModel, useMovementFormViewModel, useMovementsViewModel } from '../../viewmodels/useMovementsViewModel';
import { Banner, Button, Card, Chips, EmptyView, Field, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { StateView } from '../components/StateView';
import { colors, spacing } from '../theme';

type ListProps = NativeStackScreenProps<BodegaStackParams, 'Movements'>;

export function MovementsScreen({ navigation }: ListProps) {
  const vm = useMovementsViewModel();
  return (
    <Screen>
      <Title>Cuaderno de bodega</Title>
      <Muted>{vm.today}</Muted>
      <Row>
        <Button title="+ Salida a mostrador" onPress={() => navigation.navigate('MovementForm', { kind: 'salida' })} />
      </Row>
      <Row>
        <Button
          title="+ Entrada al cuarto frío"
          variant="secondary"
          onPress={() => navigation.navigate('MovementForm', { kind: 'entrada' })}
        />
      </Row>
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <Card>
              <StatRow label="Descargado hoy (salidas)" value={formatPounds(d.unloadedLb)} strong />
              <StatRow label="Recibido hoy (entradas)" value={formatPounds(d.receivedLb)} />
            </Card>
            {d.movements.length === 0 ? (
              <EmptyView title="Sin movimientos hoy" message="Anota aquí cada descarga del cuarto frío, igual que en el cuaderno." />
            ) : (
              d.movements.map((m) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('MovementDetail', { id: m.id })}
                >
                  <Card>
                    <Row>
                      <Text
                        style={{
                          fontWeight: '800',
                          color: m.kind === 'salida' ? colors.primary : colors.success,
                          width: 70,
                        }}
                      >
                        {m.kind === 'salida' ? 'SALIDA' : 'ENTRADA'}
                      </Text>
                      <Text style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>{m.productName}</Text>
                      <Text style={{ fontSize: 16, fontWeight: '800' }}>{formatPounds(m.pounds)}</Text>
                    </Row>
                    <Muted>
                      {m.coldRoom} · {new Date(m.createdAt).toLocaleTimeString()} · {m.recordedBy}
                      {m.note ? ` · ${m.note}` : ''}
                    </Muted>
                    {m.kind === 'salida' ? (
                      m.reception ? (
                        <Text
                          style={{
                            fontWeight: '600',
                            color: m.reception.receivedLb === m.pounds ? colors.success : colors.warning,
                          }}
                        >
                          {m.reception.receivedLb === m.pounds
                            ? `✓ Caja recibió completo (${m.reception.recordedBy})`
                            : `⚠ Caja recibió ${formatPounds(m.reception.receivedLb)} (${m.reception.recordedBy})`}
                        </Text>
                      ) : (
                        <Text style={{ color: colors.muted, fontWeight: '600' }}>⏳ Pendiente de confirmar en caja</Text>
                      )
                    ) : null}
                  </Card>
                </Pressable>
              ))
            )}
          </>
        )}
      </StateView>
    </Screen>
  );
}

type FormProps = NativeStackScreenProps<BodegaStackParams, 'MovementForm'>;

export function MovementFormScreen({ route, navigation }: FormProps) {
  const vm = useMovementFormViewModel(route.params.kind);
  const isSalida = vm.kind === 'salida';

  return (
    <Screen>
      <Title>{isSalida ? 'Salida del cuarto frío' : 'Entrada al cuarto frío'}</Title>
      <Muted>
        {isSalida
          ? 'Carne que sale del cuarto frío hacia el mostrador.'
          : 'Carne que llega del proveedor o matadero y se guarda en el cuarto frío.'}
      </Muted>

      <StateView state={vm.productsState}>
        {() =>
          vm.products.length === 0 ? (
            <EmptyView title="No hay productos" message="El dueño debe agregar los cortes primero." />
          ) : (
            <>
              <Label>Producto</Label>
              <Chips
                options={vm.products.map((p) => {
                  const stock = vm.stock.find((s) => s.productId === p.id)?.coldRoomLb ?? 0;
                  return { value: p.id, label: p.name, badge: `${stock.toFixed(1)} lb en frío` };
                })}
                value={vm.fields.productId}
                onChange={vm.set.selectProduct}
              />
              {vm.errors.product ? <Muted>{vm.errors.product}</Muted> : null}

              <Label>Cuarto frío</Label>
              <Chips
                options={COLD_ROOMS.map((c) => ({ value: c, label: c }))}
                value={vm.fields.coldRoom}
                onChange={vm.set.setColdRoom}
              />

              <Field
                label="Libras"
                value={vm.fields.pounds}
                onChangeText={vm.set.setPounds}
                keyboardType="decimal-pad"
                placeholder="0.00"
                error={vm.fields.pounds ? vm.errors.pounds : null}
              />
              {vm.stockWarning ? <Banner tone="warning">{vm.stockWarning}</Banner> : null}

              <Field
                label="Costo por libra (C$)"
                value={vm.fields.unitCost}
                onChangeText={vm.set.setUnitCost}
                keyboardType="decimal-pad"
                editable={vm.canEditCost}
                hint={vm.canEditCost ? undefined : 'Lo define el dueño en Productos.'}
                error={vm.fields.unitCost ? vm.errors.cost : null}
              />
              {vm.totalCostCents !== null ? (
                <StatRow label="Costo total" value={formatCordobas(vm.totalCostCents)} strong />
              ) : null}

              <Field
                label="Nota (opcional)"
                value={vm.fields.note}
                onChangeText={vm.set.setNote}
                placeholder={isSalida ? 'ej. para el mostrador 2' : 'ej. factura #123, proveedor'}
                maxLength={500}
              />

              <Card>
                <Label>Foto de respaldo (opcional)</Label>
                <Muted>{isSalida ? 'Foto de la hoja del cuaderno.' : 'Foto de la factura del proveedor.'}</Muted>
                {vm.photo ? (
                  <>
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${vm.photo}` }}
                      style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8 }}
                      resizeMode="cover"
                      accessibilityLabel="Foto de respaldo"
                    />
                    <Row>
                      <Button title="Repetir" variant="ghost" onPress={() => void vm.capturePhoto()} />
                      <Button title="Quitar" variant="ghost" onPress={vm.removePhoto} />
                    </Row>
                  </>
                ) : (
                  <Button title="📷 Tomar foto" variant="secondary" onPress={() => void vm.capturePhoto()} />
                )}
                {vm.photoMessage ? <Banner tone="warning">{vm.photoMessage}</Banner> : null}
              </Card>

              {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
              <Button
                title="Guardar"
                loading={vm.submit.status === 'saving'}
                onPress={async () => {
                  if (await vm.save()) navigation.goBack();
                }}
              />
            </>
          )
        }
      </StateView>
    </Screen>
  );
}

type DetailProps = NativeStackScreenProps<BodegaStackParams, 'MovementDetail'>;

export function MovementDetailScreen({ route }: DetailProps) {
  const { state, reload } = useMovementDetailViewModel(route.params.id);
  return (
    <Screen>
      <StateView state={state} onRetry={reload}>
        {({ movement, product }) =>
          !movement ? (
            <EmptyView title="No encontrado" message="Este movimiento ya no existe." />
          ) : (
            <>
              <Title>
                {movement.kind === 'salida' ? 'Salida' : 'Entrada'} · {product?.name ?? '—'}
              </Title>
              <Card>
                <StatRow label="Libras" value={formatPounds(movement.pounds)} strong />
                <StatRow label="Cuarto frío" value={movement.coldRoom} />
                <StatRow label="Anotado por" value={movement.recordedBy} />
                <StatRow label="Hora" value={new Date(movement.createdAt).toLocaleString()} />
                {movement.note ? <Muted>Nota: {movement.note}</Muted> : null}
              </Card>
              {movement.photoBase64 ? (
                <View style={{ gap: spacing.sm }}>
                  <Label>Foto de respaldo</Label>
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${movement.photoBase64}` }}
                    style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10 }}
                    resizeMode="contain"
                    accessibilityLabel="Foto de respaldo"
                  />
                </View>
              ) : (
                <Muted>Sin foto (o fue tomada en otro teléfono: las fotos no se sincronizan).</Muted>
              )}
            </>
          )
        }
      </StateView>
    </Screen>
  );
}
