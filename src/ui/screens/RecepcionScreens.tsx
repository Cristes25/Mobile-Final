import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, Text } from 'react-native';

import { formatPounds } from '../../domain/money';
import type { RecibirStackParams } from '../../navigation/types';
import { useReceptionFormViewModel, useReceptionsViewModel } from '../../viewmodels/useReceptionsViewModel';
import { Banner, Button, Card, EmptyView, Field, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { StateView } from '../components/StateView';
import { colors } from '../theme';

type ListProps = NativeStackScreenProps<RecibirStackParams, 'Receptions'>;

/** Caja: lo que bodega bajó del cuarto frío y falta confirmar. */
export function ReceptionsScreen({ navigation }: ListProps) {
  const vm = useReceptionsViewModel();
  return (
    <Screen>
      <Title>Recibir de bodega</Title>
      <Muted>{vm.today} · Confirma cuántas libras te llegaron de verdad al mostrador.</Muted>
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <Label>Por confirmar ({d.pending.length})</Label>
            {d.pending.length === 0 ? (
              <EmptyView title="Nada pendiente" message="Cuando bodega anote una salida, aparecerá aquí para que la confirmes." />
            ) : (
              d.pending.map((l) => (
                <Pressable
                  key={l.movement.id}
                  accessibilityRole="button"
                  accessibilityHint="Confirmar lo recibido"
                  onPress={() => navigation.navigate('ReceptionForm', { movementId: l.movement.id })}
                >
                  <Card style={{ borderColor: colors.warning }}>
                    <Row>
                      <Text style={{ flex: 1, fontSize: 16, fontWeight: '700' }}>{l.productName}</Text>
                      <Text style={{ fontSize: 16, fontWeight: '800' }}>{formatPounds(l.movement.pounds)}</Text>
                    </Row>
                    <Muted>
                      Bajó {l.movement.recordedBy} · {l.movement.coldRoom} · {new Date(l.movement.createdAt).toLocaleTimeString()}
                    </Muted>
                    <Text style={{ color: colors.warning, fontWeight: '700' }}>Toca para confirmar →</Text>
                  </Card>
                </Pressable>
              ))
            )}

            {d.confirmed.length > 0 ? (
              <>
                <Label>Ya confirmado ({d.confirmed.length})</Label>
                {d.shortLb > 0 ? <Banner tone="warning">Faltaron {formatPounds(d.shortLb)} entre bodega y caja hoy.</Banner> : null}
                {d.confirmed.map((l) => (
                  <Card key={l.movement.id}>
                    <Row>
                      <Text style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>{l.productName}</Text>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: l.differenceLb ? colors.warning : colors.success }}>
                        {formatPounds(l.reception?.receivedLb ?? 0)}
                      </Text>
                    </Row>
                    <Muted>
                      Bodega anotó {formatPounds(l.movement.pounds)}
                      {l.differenceLb ? ` · diferencia ${formatPounds(l.differenceLb)}` : ' · cuadra ✓'}
                      {l.reception?.note ? ` · ${l.reception.note}` : ''}
                    </Muted>
                  </Card>
                ))}
              </>
            ) : null}
          </>
        )}
      </StateView>
    </Screen>
  );
}

type FormProps = NativeStackScreenProps<RecibirStackParams, 'ReceptionForm'>;

export function ReceptionFormScreen({ route, navigation }: FormProps) {
  const vm = useReceptionFormViewModel(route.params.movementId);
  return (
    <Screen>
      <StateView state={vm.state}>
        {() =>
          !vm.movement ? (
            <EmptyView title="No encontrada" message="Esta salida ya no existe." />
          ) : vm.already ? (
            <EmptyView
              title="Ya confirmada"
              message={`Se confirmaron ${formatPounds(vm.already.receivedLb)} (${vm.already.recordedBy}).`}
            />
          ) : (
            <>
              <Title>{vm.productName}</Title>
              <Card>
                <StatRow label="Bodega dice que bajó" value={formatPounds(vm.movement.pounds)} strong />
                <StatRow label="Cuarto frío" value={vm.movement.coldRoom} />
                <StatRow label="Anotado por" value={vm.movement.recordedBy} />
              </Card>
              <Field
                label="Libras que recibiste"
                value={vm.received}
                onChangeText={vm.setReceived}
                keyboardType="decimal-pad"
                error={vm.invalid ? 'Escribe un número (0 si no llegó nada).' : null}
                hint="Pesa la carne al recibirla. Si cuadra, deja el número como está."
              />
              {vm.differenceLb !== null && vm.differenceLb !== 0 ? (
                <Banner tone="warning">
                  {vm.differenceLb > 0
                    ? `Faltan ${formatPounds(vm.differenceLb)} respecto a lo que anotó bodega.`
                    : `Llegaron ${formatPounds(-vm.differenceLb)} de más respecto a lo que anotó bodega.`}
                </Banner>
              ) : null}
              <Field
                label={vm.differenceLb ? 'Nota (obligatoria si hay diferencia)' : 'Nota (opcional)'}
                value={vm.note}
                onChangeText={vm.setNote}
                placeholder="ej. venía con mucho hueso / se pesó en otra balanza"
                maxLength={500}
              />
              {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
              <Button
                title="Confirmar recepción"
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
