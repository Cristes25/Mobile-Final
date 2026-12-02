/**
 * Sistema de componentes. Reciben props y dibujan; no tocan datos, red ni hardware.
 * Todos los valores visuales salen de ../theme (nada de hex, fontSize o radios sueltos).
 */
import { SymbolView } from 'expo-symbols';
import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  type StyleProp,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { css, cubicBezier, FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type IconName, icons } from '../icons';
import { colors, motion, radius, shadows, spacing, type Tone, toneColors, touchTarget, type, type TypeVariant } from '../theme';

// ---------- Texto e íconos ----------

export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: TypeVariant }) {
  return <Text style={[type[variant], style]} {...props} />;
}

export function Icon({ name, color = colors.text, size = 20 }: { name: IconName; color?: string; size?: number }) {
  return (
    <SymbolView
      name={icons[name]}
      tintColor={color}
      size={size}
      weight="semibold"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

/** Atajos con nombre para la escala tipográfica (se mantienen por compatibilidad). */
export const Title = ({ children }: { children: ReactNode }) => <AppText variant="title">{children}</AppText>;
export const Label = ({ children }: { children: ReactNode }) => <AppText variant="overline">{children}</AppText>;
export const Muted = ({ children }: { children: ReactNode }) => <AppText variant="footnote">{children}</AppText>;

// ---------- Estructura ----------

/**
 * Pantalla con scroll. Las zonas seguras las manejan el header y la barra de pestañas;
 * `topInset` solo para pantallas sin header (inicio de sesión).
 */
export function Screen({ children, scroll = true, topInset = false }: { children: ReactNode; scroll?: boolean; topInset?: boolean }) {
  const insets = useSafeAreaInsets();
  const padding = {
    padding: spacing.lg,
    paddingTop: topInset ? insets.top + spacing.lg : spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  };
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
    >
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={padding}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[padding, { flex: 1 }]}>{children}</View>
      )}
    </KeyboardAvoidingView>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.separator }} />;
}

// ---------- Presión (feedback táctil visual) ----------

const pressCss = css.create({
  base: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: motion.press,
    transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1), // = motion.easeOut
  },
  pressed: { transform: [{ scale: motion.pressScale }] },
});

/**
 * Feedback de presión: escala a 0.97 en 120 ms con ease-out (transición CSS de Reanimated,
 * corre en el hilo de UI). Se ve al presionar, la acción ocurre al soltar.
 */
function PressableScale({
  onPress,
  disabled,
  children,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  accessibilityState,
}: {
  onPress?: () => void;
  disabled?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: 'button' | 'radio';
  accessibilityState?: { selected?: boolean; disabled?: boolean; busy?: boolean };
}) {
  const [pressed, setPressed] = useState(false); // 2 renders por toque, no por frame
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      pressRetentionOffset={16}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, ...accessibilityState }}
    >
      <Animated.View style={[pressCss.base, pressed && !disabled && pressCss.pressed, style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// ---------- Tarjetas y filas ----------

const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderCurve: 'continuous',
  padding: spacing.lg,
  gap: spacing.sm,
  borderWidth: 1,
  borderColor: colors.border,
  boxShadow: shadows.card,
};

/** Tarjeta. Con `onPress` se vuelve tocable (con feedback de presión). */
export function Card({
  children,
  style,
  onPress,
  tone,
  accessibilityHint,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Resalta el borde (p. ej. algo pendiente). */
  tone?: Tone;
  accessibilityHint?: string;
}) {
  const s = [cardStyle, tone ? { borderColor: toneColors[tone].fg, borderWidth: 1.5 } : null, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <PressableScale onPress={onPress} style={s} accessibilityHint={accessibilityHint}>
      {children}
    </PressableScale>
  );
}

/**
 * Fila de lista: título a la izquierda, valor a la derecha y detalles debajo (children).
 * Se usa en bodega, ventas, recepciones y productos.
 */
export function ListRow({
  title,
  value,
  valueTone,
  leading,
  onPress,
  tone,
  accessibilityHint,
  children,
}: {
  title: string;
  value?: string;
  valueTone?: Tone;
  /** Ícono o etiqueta a la izquierda del título. */
  leading?: ReactNode;
  onPress?: () => void;
  tone?: Tone;
  accessibilityHint?: string;
  children?: ReactNode;
}) {
  return (
    <Card onPress={onPress} tone={tone} accessibilityHint={accessibilityHint}>
      <Row>
        {leading}
        <AppText variant="headline" style={{ flex: 1 }} numberOfLines={2}>
          {title}
        </AppText>
        {value ? (
          <AppText variant="amount" selectable style={valueTone ? { color: toneColors[valueTone].fg } : undefined}>
            {value}
          </AppText>
        ) : null}
        {onPress ? <Icon name="chevronRight" color={colors.placeholder} size={14} /> : null}
      </Row>
      {children}
    </Card>
  );
}

/** Etiqueta pequeña de estado con ícono. */
export function StatusText({ tone, icon, children }: { tone: Tone | 'muted'; icon: IconName; children: ReactNode }) {
  const color = tone === 'muted' ? colors.muted : toneColors[tone].fg;
  return (
    <Row style={{ gap: spacing.xs }}>
      <Icon name={icon} color={color} size={14} />
      <AppText variant="footnoteStrong" style={{ color, flexShrink: 1 }}>
        {children}
      </AppText>
    </Row>
  );
}

export function StatRow({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: Tone;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, minHeight: 28 }}>
      <AppText variant={strong ? 'headline' : 'subhead'} style={{ flexShrink: 1 }}>
        {label}
      </AppText>
      <AppText
        variant={strong ? 'amountLarge' : 'amount'}
        selectable
        style={tone ? { color: toneColors[tone].fg } : undefined}
      >
        {value}
      </AppText>
    </View>
  );
}

// ---------- Botones y entradas ----------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const buttonVariants: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary },
  secondary: { bg: colors.primarySoft, fg: colors.primaryPressed },
  ghost: { bg: 'transparent', fg: colors.text, border: colors.border },
  danger: { bg: colors.danger, fg: colors.onPrimary },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  accessibilityHint,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  const isDisabled = disabled || loading;
  return (
    <View style={[{ flexGrow: 1 }, style]}>
      <PressableScale
        onPress={onPress}
        disabled={isDisabled}
        accessibilityLabel={title}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ busy: !!loading }}
        style={{
          minHeight: touchTarget + 2,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: v.bg,
          borderWidth: v.border ? 1 : 0,
          borderColor: v.border,
          paddingHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: isDisabled ? 0.5 : 1,
        }}
      >
        {loading ? (
          <ActivityIndicator color={v.fg} />
        ) : (
          <>
            {icon ? <Icon name={icon} color={v.fg} size={18} /> : null}
            <AppText variant="button" style={{ color: v.fg }}>
              {title}
            </AppText>
          </>
        )}
      </PressableScale>
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  ...input
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const disabled = input.editable === false;
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="overline">{label}</AppText>
      <TextInput
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={label}
        {...input}
        style={[
          type.input,
          {
            minHeight: touchTarget + 4,
            borderWidth: 1,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            paddingHorizontal: spacing.md,
            backgroundColor: disabled ? colors.inputDisabled : colors.input,
            color: disabled ? colors.muted : colors.text,
          },
          input.multiline ? { minHeight: 88, paddingTop: spacing.md, textAlignVertical: 'top' } : null,
        ]}
      />
      {error ? (
        <AppText variant="footnote" selectable style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="footnote">{hint}</AppText>
      ) : null}
    </View>
  );
}

/** Selección rápida a la vista (un toque). Para cortes, cuartos fríos y forma de pago. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; badge?: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableScale
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.badge ? `${o.label}, ${o.badge}` : o.label}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: touchTarget - 4,
              justifyContent: 'center',
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : colors.card,
            }}
          >
            <AppText variant="chip" style={{ color: selected ? colors.onPrimary : colors.text }}>
              {o.label}
            </AppText>
            {o.badge ? (
              <AppText variant="caption" style={{ color: selected ? colors.primarySoft : colors.muted }}>
                {o.badge}
              </AppText>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

// ---------- Avisos y estados ----------

const TONE_ICON: Record<Tone, IconName> = { info: 'info', warning: 'warning', danger: 'danger', success: 'success' };

/**
 * Aviso. Aparece con un fundido de 200 ms (solo opacidad: no molesta con "reducir movimiento"
 * y evita que el contenido salte de golpe).
 */
export function Banner({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = toneColors[tone];
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fast).reduceMotion(ReduceMotion.System)}
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        gap: spacing.sm,
        alignItems: 'flex-start',
        padding: spacing.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: t.bg,
      }}
    >
      <Icon name={TONE_ICON[tone]} color={t.fg} size={18} />
      <AppText variant="subheadStrong" selectable style={{ color: t.fg, flex: 1 }}>
        {children}
      </AppText>
    </Animated.View>
  );
}

export function LoadingView({ message = 'Cargando…' }: { message?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="subhead">{message}</AppText>
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: spacing.xl, gap: spacing.md }}>
      <Icon name="danger" color={colors.danger} size={40} />
      <AppText variant="title" style={{ color: colors.danger }}>
        Algo salió mal
      </AppText>
      <AppText variant="callout" selectable style={{ textAlign: 'center' }}>
        {message}
      </AppText>
      {onRetry ? <Button title="Reintentar" icon="sync" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyView({ title, message, icon = 'info', action }: { title: string; message: string; icon?: IconName; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
      <Icon name={icon} color={colors.placeholder} size={32} />
      <AppText variant="headline" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      <AppText variant="subhead" style={{ textAlign: 'center' }}>
        {message}
      </AppText>
      {action}
    </Card>
  );
}
