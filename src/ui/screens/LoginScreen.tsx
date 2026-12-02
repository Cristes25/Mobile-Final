import { View } from 'react-native';

import { useLoginViewModel } from '../../viewmodels/useLoginViewModel';
import { AppText, Banner, Button, Card, Field, Icon, Screen } from '../components';
import { colors, radius, spacing } from '../theme';

export function LoginScreen() {
  const vm = useLoginViewModel();
  const busy = vm.state.status === 'submitting';

  return (
    <Screen topInset>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="store" color={colors.onPrimary} size={36} />
        </View>
        <AppText variant="largeTitle" style={{ color: colors.primary, textAlign: 'center' }}>
          Carnicería Control
        </AppText>
        <AppText variant="subhead" style={{ textAlign: 'center' }}>
          Inventario de cuartos fríos, ventas y cierre del día
        </AppText>
      </View>

      {vm.state.status === 'error' ? <Banner tone="danger">{vm.state.message}</Banner> : null}

      {vm.serverConfigured ? (
        <Card style={{ gap: spacing.md }}>
          <AppText variant="headline">Entrar con usuario</AppText>
          <AppText variant="subhead">Para varios teléfonos (bodega, caja y dueño) que se sincronizan entre sí.</AppText>
          <Field
            label="Usuario"
            value={vm.username}
            onChangeText={vm.setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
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

      <Card style={{ gap: spacing.md }}>
        <AppText variant="headline">Usar solo en este teléfono</AppText>
        <AppText variant="subhead">Sin servidor. Los datos quedan cifrados en este teléfono. Entras como dueño.</AppText>
        <Field label="Tu nombre" value={vm.localName} onChangeText={vm.setLocalName} placeholder="ej. Don Julio" />
        <Button title="Empezar" variant="secondary" onPress={vm.submitLocal} loading={busy} />
      </Card>
    </Screen>
  );
}
