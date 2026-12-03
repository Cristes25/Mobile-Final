import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { capitalize, formatCordobas, formatLongDate, formatPounds, formatTime } from '../../domain/money';
import type { PaymentMethod } from '../../domain/types';
import type { VentasStackParams } from '../../navigation/types';
import { useSaleFormViewModel, useSalesViewModel } from '../../viewmodels/useSalesViewModel';
import { AppText, Banner, Button, Chips, EmptyView, Field, HeroCard, HeroStat, IconBadge, Label, ListRow, Row, Screen } from '../components';
import type { IconName } from '../icons';
import { StateView } from '../components/StateView';
import { spacing } from '../theme';

const METHOD_LABEL: Record<PaymentMethod, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', credito: 'Crédito' };

const METHOD_ICON: Record<PaymentMethod, IconName> = { efectivo: 'sale', transferencia: 'sync', credito: 'pending' };

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'credito', label: 'Crédito (fiado)' },
];

type ListProps = NativeStackScreenProps<VentasStackParams, 'Sales'>;

export function SalesScreen({ navigation }: ListProps) {
  const vm = useSalesViewModel();
  return (
    <Screen>
      <AppText variant="subhead">{capitalize(formatLongDate(vm.today))}</AppText>
      <Button title="Nueva venta" icon="add" onPress={() => navigation.navigate('SaleForm')} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <HeroCard
              label="Total vendido hoy"
              value={formatCordobas(d.totalCents)}
              caption={`${d.sales.length} venta${d.sales.length === 1 ? '' : 's'} · ${formatPounds(d.soldLb)}`}
            >
              <Row style={{ gap: spacing.lg }}>
                <HeroStat label="En efectivo" value={formatCordobas(d.cashCents)} />
                <HeroStat label="Otras formas" value={formatCordobas(d.totalCents - d.cashCents)} />
              </Row>
            </HeroCard>
            {d.sales.length === 0 ? (
              <EmptyView icon="sale" title="Sin ventas hoy" message="Cada venta que anotes aquí se suma sola al cierre del día." />
            ) : (
              d.sales.map((s) => (
                <ListRow
                  key={s.id}
                  title={s.productName}
                  value={formatCordobas(s.totalCents)}
                  leading={<IconBadge name={METHOD_ICON[s.paymentMethod]} tone={s.paymentMethod === 'credito' ? 'warning' : 'brand'} />}
                >
                  <AppText variant="footnote">
                    {formatPounds(s.pounds)} × {formatCordobas(s.unitPriceCents)} · {METHOD_LABEL[s.paymentMethod]} ·{' '}
                    {formatTime(s.createdAt)} · {s.recordedBy}
                  </AppText>
                </ListRow>
              ))
            )}
          </>
        )}
      </StateView>
    </Screen>
  );
}

type FormProps = NativeStackScreenProps<VentasStackParams, 'SaleForm'>;

export function SaleFormScreen({ navigation }: FormProps) {
  const vm = useSaleFormViewModel();
  return (
    <Screen>
      <StateView state={vm.productsState}>
        {() =>
          vm.products.length === 0 ? (
            <EmptyView title="No hay productos" message="El dueño debe agregar los cortes primero." />
          ) : (
            <>
              <Label>Producto</Label>
              <Chips
                options={vm.products.map((p) => ({
                  value: p.id,
                  label: p.name,
                  badge: p.pricePerLbCents > 0 ? `${formatCordobas(p.pricePerLbCents)}/lb` : 'sin precio',
                }))}
                value={vm.fields.productId}
                onChange={vm.set.selectProduct}
              />
              <Field
                label="Libras"
                value={vm.fields.pounds}
                onChangeText={vm.set.setPounds}
                keyboardType="decimal-pad"
                placeholder="0.00"
                error={vm.fields.pounds ? vm.errors.pounds : null}
              />
              <Field
                label="Precio por libra (C$)"
                value={vm.fields.price}
                onChangeText={vm.set.setPrice}
                keyboardType="decimal-pad"
                error={vm.fields.price ? vm.errors.price : null}
              />
              <Label>Forma de pago</Label>
              <Chips options={METHODS} value={vm.fields.method} onChange={vm.set.setMethod} />

              <HeroCard
                label="Total a cobrar"
                value={vm.totalCents === null ? 'C$ —' : formatCordobas(vm.totalCents)}
                caption={vm.totalCents === null ? 'Elige el corte y escribe las libras' : `${vm.fields.pounds} lb × C$ ${vm.fields.price}`}
              />

              {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
              {vm.submit.status === 'saved' ? <Banner tone="success">{vm.submit.message}</Banner> : null}
              <Row>
                <Button
                  title="Guardar y otra"
                  icon="add"
                  variant="secondary"
                  loading={vm.submit.status === 'saving'}
                  onPress={async () => {
                    if (await vm.save()) vm.reset();
                  }}
                />
                <Button
                  title="Guardar"
                  icon="success"
                  loading={vm.submit.status === 'saving'}
                  onPress={async () => {
                    if (await vm.save()) navigation.goBack();
                  }}
                />
              </Row>
            </>
          )
        }
      </StateView>
    </Screen>
  );
}
