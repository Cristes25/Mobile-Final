import { Text, View } from 'react-native';

import { useLoginViewModel } from '../../viewmodels/useLoginViewModel';
import { Banner, Button, Card, Field, Muted, Screen } from '../components';
import { colors, spacing } from '../theme';

export function LoginScreen() {
  const vm = useLoginViewModel();
  const busy = vm.state.status === 'submitting';

  return (
    <Screen topInset>
      <View style={{ alignItems: 'center', marginVertical: spacing.xl }}>
        <Text style={{ fontSize: 44 }} accessibilityElementsHidden>
          🥩
        </Text>
        <Text style={{ fontSize: 28, fontWeight: '800', color: colors.primary }}>Carnicería Control</Text>
        <Muted>Inventario de cuartos fríos, ventas y cierre del día</Muted>
      </View>

      {vm.state.status === 'error' ? <Banner tone="danger">{vm.state.message}</Banner> : null}

      {vm.serverConfigured ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>Entrar con usuario</Text>
          <Muted>Para varios teléfonos (bodega, caja y dueño) que se sincronizan entre sí.</Muted>
          <Field
            label="Usuario"
            value={vm.username}
            onChangeText={vm.setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            placeholder="ej. bodega1"
          />
          <Field
            label="PIN"
            value={vm.pin}
            onChangeText={vm.setPin}
            keyboardType="number-pad"
            secureTextEntry
            autoComplete="off"
            placeholder="••••"
          />
          <Button title="Entrar" onPress={vm.submitLogin} loading={busy} />
        </Card>
      ) : null}

      <Card>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>Usar solo en este teléfono</Text>
        <Muted>Sin servidor. Los datos quedan cifrados en este teléfono. Entras como dueño.</Muted>
        <Field label="Tu nombre" value={vm.localName} onChangeText={vm.setLocalName} placeholder="ej. Don Julio" />
        <Button title="Empezar" variant="secondary" onPress={vm.submitLocal} loading={busy} />
      </Card>
    </Screen>
  );
}
