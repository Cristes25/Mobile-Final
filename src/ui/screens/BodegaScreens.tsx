import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { Image, View } from 'react-native';

import { formatCordobas, formatLongDate, formatPounds, formatShortDate, formatTime } from '../../domain/money';
import type { BodegaStackParams } from '../../navigation/types';
import { COLD_ROOMS, useMovementDetailViewModel, useMovementFormViewModel, useMovementsViewModel } from '../../viewmodels/useMovementsViewModel';
import {
  AppText,
  Banner,
  Button,
  Card,
  Chips,
  EmptyView,
  Field,
  HeroCard,
  HeroStat,
  IconBadge,
  Label,
  ListRow,
  Muted,
  Row,
  Screen,
  StatRow,
  StatusText,
} from '../components';
import { StateView } from '../components/StateView';
import { colors, radius, spacing } from '../theme';

type ListProps = NativeStackScreenProps<BodegaStackParams, 'Movements'>;

export function MovementsScreen({ navigation }: ListProps) {
  const vm = useMovementsViewModel();
  return (
    <Screen>
      <AppText variant="subhead">Cuaderno de bodega · {formatLongDate(vm.today)}</AppText>
      <Button title="Salida a mostrador" icon="add" onPress={() => navigation.navigate('MovementForm', { kind: 'salida' })} />
      <Button
        title="Entrada al cuarto frío"
        icon="add"
        variant="secondary"
        onPress={() => navigation.navigate('MovementForm', { kind: 'entrada' })}
      />
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <HeroCard label="Descargado hoy" value={formatPounds(d.unloadedLb)} caption="Salidas del cuarto frío al mostrador">
              <Row style={{ gap: spacing.lg }}>
                <HeroStat label="Entradas del matadero" value={formatPounds(d.receivedLb)} />
                <HeroStat label="Movimientos" value={String(d.movements.length)} />
              </Row>
            </HeroCard>
            {d.movements.length === 0 ? (
              <EmptyView
                icon="coldRoom"
                title="Sin movimientos hoy"
                message="Anota aquí cada descarga del cuarto frío, igual que en el cuaderno."
              />
            ) : (
              d.movements.map((m) => (
                <ListRow
                  key={m.id}
                  title={m.productName}
                  value={formatPounds(m.pounds)}
                  leading={<IconBadge name={m.kind === 'salida' ? 'coldRoom' : 'receive'} tone={m.kind === 'salida' ? 'brand' : 'success'} />}
                  onPress={() => navigation.navigate('MovementDetail', { id: m.id })}
                  accessibilityHint="Ver detalle y foto"
                >
                  <AppText variant="footnote">
                    {m.kind === 'salida' ? 'Salida' : 'Entrada'} · {m.coldRoom} · {formatTime(m.createdAt)} ·{' '}
                    {m.recordedBy}
                    {m.note ? ` · ${m.note}` : ''}
                  </AppText>
                  {m.kind === 'salida' ? (
                    m.reception ? (
                      m.reception.receivedLb === m.pounds ? (
                        <StatusText tone="success" icon="success">
                          Caja recibió completo ({m.reception.recordedBy})
                        </StatusText>
                      ) : (
                        <StatusText tone="warning" icon="warning">
                          Caja recibió {formatPounds(m.reception.receivedLb)} ({m.reception.recordedBy})
                        </StatusText>
                      )
                    ) : (
                      <StatusText tone="muted" icon="pending">
                        Pendiente de confirmar en caja
                      </StatusText>
                    )
                  ) : null}
                </ListRow>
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
      <AppText variant="subhead">
        {isSalida
          ? 'Carne que sale del cuarto frío hacia el mostrador. Caja confirmará lo que reciba.'
          : 'Carne que llega del matadero y se guarda en el cuarto frío.'}
      </AppText>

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
                      style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, borderCurve: 'continuous' }}
                      resizeMode="cover"
                      accessibilityLabel="Foto de respaldo"
                    />
                    <Row>
                      <Button title="Repetir" icon="camera" variant="ghost" onPress={() => void vm.capturePhoto()} />
                      <Button title="Quitar" variant="ghost" onPress={vm.removePhoto} />
                    </Row>
                  </>
                ) : (
                  <Button title="Tomar foto" icon="camera" variant="secondary" onPress={() => void vm.capturePhoto()} />
                )}
                {vm.photoMessage ? <Banner tone="warning">{vm.photoMessage}</Banner> : null}
              </Card>

              {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
              <Button
                title="Guardar"
                icon="success"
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

export function MovementDetailScreen({ route, navigation }: DetailProps) {
  const { state, reload } = useMovementDetailViewModel(route.params.id);
  const loaded = state.status === 'success' || state.status === 'offline' ? state.data : null;
  // El título va en el header nativo, no dentro de la pantalla.
  const headerTitle = loaded?.movement
    ? `${loaded.movement.kind === 'salida' ? 'Salida' : 'Entrada'} · ${loaded.product?.name ?? '—'}`
    : 'Detalle';
  useLayoutEffect(() => {
    navigation.setOptions({ title: headerTitle });
  }, [navigation, headerTitle]);
  return (
    <Screen>
      <StateView state={state} onRetry={reload}>
        {({ movement }) =>
          !movement ? (
            <EmptyView title="No encontrado" message="Este movimiento ya no existe." />
          ) : (
            <>
              <Card>
                <StatRow label="Libras" value={formatPounds(movement.pounds)} strong />
                <StatRow label="Cuarto frío" value={movement.coldRoom} />
                <StatRow label="Anotado por" value={movement.recordedBy} />
                <StatRow label="Hora" value={`${formatShortDate(movement.businessDate)} · ${formatTime(movement.createdAt)}`} />
                {movement.note ? <Muted>Nota: {movement.note}</Muted> : null}
              </Card>
              {movement.photoBase64 ? (
                <View style={{ gap: spacing.sm }}>
                  <Label>Foto de respaldo</Label>
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${movement.photoBase64}` }}
                    style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg, borderCurve: 'continuous' }}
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
