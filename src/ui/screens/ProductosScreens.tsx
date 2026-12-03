import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Host, Picker, Switch } from '@expo/ui';

import { formatCordobas } from '../../domain/money';
import type { Species } from '../../domain/types';
import type { PedidoStackParams } from '../../navigation/types';
import { useProductFormViewModel, useProductsViewModel } from '../../viewmodels/useProductsViewModel';
import { AppText, Banner, Button, Card, EmptyView, Field, IconBadge, ListRow, Row, Screen, StatusText } from '../components';
import { StateView } from '../components/StateView';

const SPECIES_LABEL: Record<Species, string> = { res: 'Res', cerdo: 'Cerdo', pollo: 'Pollo', otro: 'Otro' };
const SPECIES_TONE: Record<Species, 'brand' | 'gold' | 'warning' | 'neutral'> = { res: 'brand', cerdo: 'gold', pollo: 'warning', otro: 'neutral' };

const SPECIES: { value: Species; label: string }[] = [
  { value: 'res', label: 'Res' },
  { value: 'cerdo', label: 'Cerdo' },
  { value: 'pollo', label: 'Pollo' },
  { value: 'otro', label: 'Otro' },
];

type ListProps = NativeStackScreenProps<PedidoStackParams, 'Products'>;

export function ProductsScreen({ navigation }: ListProps) {
  const vm = useProductsViewModel();
  return (
    <Screen>
      <Button title="Nuevo corte" icon="add" onPress={() => navigation.navigate('ProductForm', { id: null })} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {(products) =>
          products.length === 0 ? (
            <EmptyView
              icon="product"
              title="Sin productos"
              message="Agrega tus cortes uno por uno o carga una lista inicial y luego ponles precio."
              action={<Button title="Cargar cortes comunes" variant="secondary" loading={vm.seeding} onPress={() => void vm.loadStarterProducts()} />}
            />
          ) : (
            products.map((p) => {
              const missingPrice = p.costPerLbCents === 0 || p.pricePerLbCents === 0;
              return (
                <ListRow
                  key={p.id}
                  title={p.name}
                  value={missingPrice ? undefined : `${formatCordobas(p.pricePerLbCents)}/lb`}
                  tone={missingPrice ? 'danger' : undefined}
                  leading={<IconBadge name="product" tone={!p.active ? 'neutral' : SPECIES_TONE[p.species]} />}
                  onPress={() => navigation.navigate('ProductForm', { id: p.id })}
                  accessibilityHint="Editar costo y precio"
                >
                  {missingPrice ? (
                    <StatusText tone="danger" icon="warning">
                      Sin costo o precio: toca para completar
                    </StatusText>
                  ) : (
                    <AppText variant="footnote">
                      {SPECIES_LABEL[p.species]} · costo {formatCordobas(p.costPerLbCents)}/lb
                    </AppText>
                  )}
                  {!p.active ? (
                    <StatusText tone="muted" icon="pending">
                      Inactivo: no aparece en ventas ni bodega
                    </StatusText>
                  ) : null}
                </ListRow>
              );
            })
          )
        }
      </StateView>
    </Screen>
  );
}

type FormProps = NativeStackScreenProps<PedidoStackParams, 'ProductForm'>;

export function ProductFormScreen({ route, navigation }: FormProps) {
  const vm = useProductFormViewModel(route.params.id);
  return (
    <Screen>
      <StateView state={vm.state}>
        {() => (
          <>
            <Field label="Nombre" value={vm.fields.name} onChangeText={vm.set.setName} placeholder="ej. Posta de res" maxLength={80} error={vm.fields.name ? vm.errors.name : null} />
            {/* Controles nativos (@expo/ui): menú SwiftUI / Compose. */}
            <Card>
              <Row>
                <AppText variant="callout" style={{ flex: 1 }}>
                  Tipo de carne
                </AppText>
                <Host matchContents>
                  <Picker selectedValue={vm.fields.species} onValueChange={vm.set.setSpecies} accessibilityLabel="Tipo de carne">
                    {SPECIES.map((o) => (
                      <Picker.Item key={o.value} label={o.label} value={o.value} />
                    ))}
                  </Picker>
                </Host>
              </Row>
            </Card>
            <Field label="Costo por libra (C$)" value={vm.fields.cost} onChangeText={vm.set.setCost} keyboardType="decimal-pad" error={vm.fields.cost ? vm.errors.cost : null} />
            <Field label="Precio de venta por libra (C$)" value={vm.fields.price} onChangeText={vm.set.setPrice} keyboardType="decimal-pad" error={vm.fields.price ? vm.errors.price : null} />
            {vm.errors.margin ? <Banner tone="warning">{vm.errors.margin}</Banner> : null}
            <Card>
              <Host matchContents={{ vertical: true }}>
                <Switch label="Activo (aparece en ventas y bodega)" value={vm.fields.active} onValueChange={vm.set.setActive} />
              </Host>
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
        )}
      </StateView>
    </Screen>
  );
}
