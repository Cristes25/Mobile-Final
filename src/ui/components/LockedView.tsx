import { View } from 'react-native';

import { colors, radius, spacing } from '../theme';
import { AppText, Banner, Button, Icon, Screen } from './index';

/** Pantalla de candado para información del dueño (costos y ganancias). */
export function LockedView({
  title,
  message,
  error,
  onUnlock,
}: {
  title: string;
  message: string;
  error: string | null;
  onUnlock: () => void;
}) {
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.lg }}>
        {/* Sello: candado dentro de un doble anillo dorado */}
        <View style={{ padding: spacing.sm, borderRadius: radius.full, borderWidth: 1, borderColor: colors.rule }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: radius.full,
              borderWidth: 1.5,
              borderColor: colors.gold,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="lock" color={colors.primary} size={38} />
          </View>
        </View>
        <AppText variant="title" style={{ textAlign: 'center' }}>
          {title}
        </AppText>
        <AppText variant="subhead" style={{ textAlign: 'center' }}>
          {message}
        </AppText>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Button title="Desbloquear" icon="unlock" onPress={onUnlock} style={{ alignSelf: 'stretch', flexGrow: 0 }} />
      </View>
    </Screen>
  );
}
