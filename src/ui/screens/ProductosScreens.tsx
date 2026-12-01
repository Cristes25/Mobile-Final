import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, Switch, Text } from 'react-native';

import { formatCordobas } from '../../domain/money';
import type { Species } from '../../domain/types';
import type { ProductosStackParams } from '../../navigation/types';
import { useProductFormViewModel, useProductsViewModel } from '../../viewmodels/useProductsViewModel';
import { Banner, Button, Card, Chips, EmptyView, Field, Label, Muted, Row, Screen, Title } from '../components';
import { StateView } from '../components/StateView';
import { colors } from '../theme';

const SPECIES: { value: Species; label: string }[] = [
  { value: 'res', label: 'Res' },
  { value: 'cerdo', label: 'Cerdo' },
  { value: 'pollo', label: 'Pollo' },
  { value: 'otro', label: 'Otro' },
];

type ListProps = NativeStackScreenProps<ProductosStackParams, 'Products'>;

export function ProductsScreen({ navigation }: ListProps) {
  const vm = useProductsViewModel();
  return (
    <Screen>
      <Title>Productos</Title>
      <Button title="+ Nuevo corte" onPress={() => navigation.navigate('ProductForm', { id: null })} />
      <StateView state={vm.state} onRetry={vm.reload}>
        {(products) =>
          products.length === 0 ? (
            <EmptyView
              title="Sin productos"
              message="Agrega tus cortes uno por uno o carga una lista inicial y luego ponles precio."
              action={<Button title="Cargar cortes comunes" variant="secondary" loading={vm.seeding} onPress={() => void vm.loadStarterProducts()} />}
            />
          ) : (
            products.map((p) => {
              const missingPrice = p.costPerLbCents === 0 || p.pricePerLbCents === 0;
              return (
                <Pressable key={p.id} accessibilityRole="button" onPress={() => navigation.navigate('ProductForm', { id: p.id })}>
                  <Card style={!p.active ? { opacity: 0.5 } : undefined}>
                    <Row>
                      <Text style={{ flex: 1, fontSize: 16, fontWeight: '700' }}>{p.name}</Text>
                      <Muted>{p.species}</Muted>
                    </Row>
                    {missingPrice ? (
                      <Text style={{ color: colors.danger, fontWeight: '600' }}>Sin costo o precio: toca para completar</Text>
                    ) : (
                      <Muted>
                        Costo {formatCordobas(p.costPerLbCents)}/lb · Precio {formatCordobas(p.pricePerLbCents)}/lb
                        {p.active ? '' : ' · inactivo'}
                      </Muted>
                    )}
                  </Card>
                </Pressable>
              );
            })
          )
        }
      </StateView>
    </Screen>
  );
}

type FormProps = NativeStackScreenProps<ProductosStackParams, 'ProductForm'>;

export function ProductFormScreen({ route, navigation }: FormProps) {
  const vm = useProductFormViewModel(route.params.id);
  return (
    <Screen>
      <Title>{vm.isNew ? 'Nuevo corte' : 'Editar corte'}</Title>
      <StateView state={vm.state}>
        {() => (
          <>
            <Field label="Nombre" value={vm.fields.name} onChangeText={vm.set.setName} placeholder="ej. Posta de res" maxLength={80} error={vm.fields.name ? vm.errors.name : null} />
            <Label>Tipo</Label>
            <Chips options={SPECIES} value={vm.fields.species} onChange={vm.set.setSpecies} />
            <Field label="Costo por libra (C$)" value={vm.fields.cost} onChangeText={vm.set.setCost} keyboardType="decimal-pad" error={vm.fields.cost ? vm.errors.cost : null} />
            <Field label="Precio de venta por libra (C$)" value={vm.fields.price} onChangeText={vm.set.setPrice} keyboardType="decimal-pad" error={vm.fields.price ? vm.errors.price : null} />
            {vm.errors.margin ? <Banner tone="warning">{vm.errors.margin}</Banner> : null}
            <Row>
              <Text style={{ flex: 1, fontSize: 16 }}>Activo (aparece en ventas y bodega)</Text>
              <Switch value={vm.fields.active} onValueChange={vm.set.setActive} accessibilityLabel="Producto activo" />
            </Row>
            {vm.submit.status === 'error' ? <Banner tone="danger">{vm.submit.message}</Banner> : null}
            <Button
              title="Guardar"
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
