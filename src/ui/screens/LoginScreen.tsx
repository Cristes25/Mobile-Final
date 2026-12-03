import { View } from 'react-native';

import { useLoginViewModel } from '../../viewmodels/useLoginViewModel';
import { AppText, Banner, Button, Card, Field, Label, Screen } from '../components';
import { colors, heroGradient, radius, shadows, spacing } from '../theme';

/** Sello de la marca: monograma en serif sobre vino, con doble anillo dorado. */
function BrandSeal() {
  return (
    <View style={{ padding: spacing.xs, borderRadius: radius.full, borderWidth: 1, borderColor: colors.gold }}>
      <View
        style={{
          width: 92,
          height: 92,
          borderRadius: radius.full,
          backgroundColor: colors.primaryPressed,
          experimental_backgroundImage: heroGradient,
          boxShadow: shadows.hero,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.5,
          borderColor: colors.goldOnPrimary,
        }}
      >
        <AppText variant="title" style={{ color: colors.onPrimary, letterSpacing: 1 }} accessibilityElementsHidden>
          CC
        </AppText>
      </View>
    </View>
  );
}

export function LoginScreen() {
  const vm = useLoginViewModel();
  const busy = vm.state.status === 'submitting';

  return (
    <Screen topInset>
      <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxxl, paddingBottom: spacing.lg }}>
        <BrandSeal />
        <AppText variant="largeTitle" style={{ textAlign: 'center' }} accessibilityRole="header">
          Carnicería Control
        </AppText>
        <AppText variant="subhead" style={{ textAlign: 'center' }}>
          El cuaderno de la carnicería, ahora en tu teléfono
        </AppText>
      </View>

      {vm.state.status === 'error' ? <Banner tone="danger">{vm.state.message}</Banner> : null}

      {vm.serverConfigured ? (
        <Card style={{ gap: spacing.lg }}>
          <Label>Entrar con usuario</Label>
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
          <AppText variant="footnote" style={{ textAlign: 'center' }}>
            Bodega, caja y dueño se sincronizan entre teléfonos.
          </AppText>
        </Card>
      ) : null}

      <Card style={{ gap: spacing.lg }}>
        <Label>Usar solo en este teléfono</Label>
        <AppText variant="subhead">Sin servidor. Los datos quedan cifrados en este teléfono y entras como dueño.</AppText>
        <Field label="Tu nombre" value={vm.localName} onChangeText={vm.setLocalName} placeholder="ej. Don Julio" />
        <Button title="Empezar" variant="secondary" onPress={vm.submitLocal} loading={busy} />
      </Card>
    </Screen>
  );
}
