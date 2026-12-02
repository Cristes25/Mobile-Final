import { View } from 'react-native';

import { colors, spacing } from '../theme';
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
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md }}>
        <Icon name="lock" color={colors.primary} size={56} />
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
