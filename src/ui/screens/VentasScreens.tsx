import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import { formatCordobas, formatPounds } from '../../domain/money';
import type { PaymentMethod } from '../../domain/types';
import type { VentasStackParams } from '../../navigation/types';
import { useSaleFormViewModel, useSalesViewModel } from '../../viewmodels/useSalesViewModel';
import { Banner, Button, Card, Chips, EmptyView, Field, Label, Muted, Row, Screen, StatRow, Title } from '../components';
import { StateView } from '../components/StateView';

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
      <Title>Ventas</Title>
      <Muted>{vm.today}</Muted>
      <Button title="+ Nueva venta" onPress={() => navigation.navigate('SaleForm')} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {(d) => (
          <>
            <Card>
              <StatRow label="Total vendido hoy" value={formatCordobas(d.totalCents)} strong />
              <StatRow label="En efectivo" value={formatCordobas(d.cashCents)} />
              <StatRow label="Libras vendidas" value={formatPounds(d.soldLb)} />
            </Card>
            {d.sales.length === 0 ? (
              <EmptyView title="Sin ventas hoy" message="Cada venta que anotes aquí se suma sola al cierre del día." />
            ) : (
              d.sales.map((s) => (
                <Card key={s.id}>
                  <Row>
                    <Text style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>{s.productName}</Text>
                    <Text style={{ fontSize: 16, fontWeight: '800' }}>{formatCordobas(s.totalCents)}</Text>
                  </Row>
                  <Muted>
                    {formatPounds(s.pounds)} × {formatCordobas(s.unitPriceCents)} · {s.paymentMethod} ·{' '}
                    {new Date(s.createdAt).toLocaleTimeString()} · {s.recordedBy}
                  </Muted>
                </Card>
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
      <Title>Nueva venta</Title>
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

              <Card>
                <StatRow label="Total a cobrar" value={vm.totalCents === null ? '—' : formatCordobas(vm.totalCents)} strong />
              </Card>

              {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
              {vm.submit.status === 'saved' ? <Banner tone="success">{vm.submit.message}</Banner> : null}
              <Row>
                <Button
                  title="Guardar y otra"
                  variant="secondary"
                  loading={vm.submit.status === 'saving'}
                  onPress={async () => {
                    if (await vm.save()) vm.reset();
                  }}
                />
                <Button
                  title="Guardar"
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
