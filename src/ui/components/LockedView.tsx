import { Text, View } from 'react-native';

import { spacing } from '../theme';
import { Banner, Button, Muted, Screen, Title } from './index';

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
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.md }}>
        <Text style={{ fontSize: 48, textAlign: 'center' }} accessibilityElementsHidden>
          🔒
        </Text>
        <Title>{title}</Title>
        <Muted>{message}</Muted>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Button title="Desbloquear" onPress={onUnlock} />
      </View>
    </Screen>
  );
}
