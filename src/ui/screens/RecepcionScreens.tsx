import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { formatPounds } from '../../domain/money';
import type { RecibirStackParams } from '../../navigation/types';
import { useReceptionFormViewModel, useReceptionsViewModel } from '../../viewmodels/useReceptionsViewModel';
import { AppText, Banner, Button, Card, EmptyView, Field, Icon, Label, ListRow, Screen, StatRow, StatusText } from '../components';
import { StateView } from '../components/StateView';
import { colors } from '../theme';

type ListProps = NativeStackScreenProps<RecibirStackParams, 'Receptions'>;

/** Caja: lo que bodega bajó del cuarto frío y falta confirmar. */
export function ReceptionsScreen({ navigation }: ListProps) {
  const vm = useReceptionsViewModel();
  return (
    <Screen>
      <AppText variant="subhead">{vm.today} · Confirma cuántas libras te llegaron de verdad al mostrador.</AppText>
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <Label>Por confirmar ({d.pending.length})</Label>
            {d.pending.length === 0 ? (
              <EmptyView icon="success" title="Nada pendiente" message="Cuando bodega anote una salida, aparecerá aquí para que la confirmes." />
            ) : (
              d.pending.map((l) => (
                <ListRow
                  key={l.movement.id}
                  title={l.productName}
                  value={formatPounds(l.movement.pounds)}
                  tone="warning"
                  leading={<Icon name="pending" color={colors.warning} size={18} />}
                  onPress={() => navigation.navigate('ReceptionForm', { movementId: l.movement.id })}
                  accessibilityHint="Confirmar lo recibido"
                >
                  <AppText variant="footnote">
                    Bajó {l.movement.recordedBy} · {l.movement.coldRoom} · {new Date(l.movement.createdAt).toLocaleTimeString()}
                  </AppText>
                  <StatusText tone="warning" icon="receive">
                    Toca para pesar y confirmar
                  </StatusText>
                </ListRow>
              ))
            )}

            {d.confirmed.length > 0 ? (
              <>
                <Label>Ya confirmado ({d.confirmed.length})</Label>
                {d.shortLb > 0 ? <Banner tone="warning">Faltaron {formatPounds(d.shortLb)} entre bodega y caja hoy.</Banner> : null}
                {d.confirmed.map((l) => (
                  <ListRow
                    key={l.movement.id}
                    title={l.productName}
                    value={formatPounds(l.reception?.receivedLb ?? 0)}
                    valueTone={l.differenceLb ? 'warning' : 'success'}
                    leading={
                      <Icon name={l.differenceLb ? 'warning' : 'success'} color={l.differenceLb ? colors.warning : colors.success} size={18} />
                    }
                  >
                    <AppText variant="footnote">
                      Bodega anotó {formatPounds(l.movement.pounds)}
                      {l.differenceLb ? ` · diferencia ${formatPounds(l.differenceLb)}` : ' · cuadra'}
                      {l.reception?.note ? ` · ${l.reception.note}` : ''}
                    </AppText>
                  </ListRow>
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
              <AppText variant="title">{vm.productName}</AppText>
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
