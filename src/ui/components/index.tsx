/**
 * Sistema de componentes — estilo "libro contable".
 * Reciben props y dibujan; no tocan datos, red ni hardware.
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
import {
  colors,
  heroGradient,
  motion,
  radius,
  shadows,
  spacing,
  type Tone,
  toneColors,
  touchTarget,
  type,
  type TypeVariant,
} from '../theme';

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

type BadgeTone = Tone | 'brand' | 'gold' | 'neutral';

const badgeColors: Record<BadgeTone, { fg: string; bg: string }> = {
  ...toneColors,
  brand: { fg: colors.primary, bg: colors.primarySoft },
  gold: { fg: colors.goldInk, bg: colors.goldSoft },
  neutral: { fg: colors.muted, bg: colors.tint },
};

/** Ícono dentro de un círculo de color suave (filas, estados vacíos, candado). */
export function IconBadge({ name, tone = 'brand', size = 36 }: { name: IconName; tone?: BadgeTone; size?: number }) {
  const c = badgeColors[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.full,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} color={c.fg} size={Math.round(size * 0.5)} />
    </View>
  );
}

/** Encabezado de sección: versalitas doradas + renglón dorado hasta el borde. */
export function Label({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <AppText variant="overline">{children}</AppText>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.rule, opacity: 0.6 }} />
    </View>
  );
}

export const Title = ({ children }: { children: ReactNode }) => <AppText variant="title">{children}</AppText>;
export const Muted = ({ children }: { children: ReactNode }) => <AppText variant="footnote">{children}</AppText>;

// ---------- Estructura ----------

/**
 * Pantalla con scroll sobre "papel". Las zonas seguras las manejan el header y la barra
 * de pestañas; `topInset` solo para pantallas sin header (inicio de sesión).
 */
export function Screen({ children, scroll = true, topInset = false }: { children: ReactNode; scroll?: boolean; topInset?: boolean }) {
  const insets = useSafeAreaInsets();
  const padding = {
    padding: spacing.lg,
    paddingTop: topInset ? insets.top + spacing.lg : spacing.sm,
    paddingBottom: spacing.huge,
    gap: spacing.lg,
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
      <Animated.View style={[pressCss.base, pressed && !disabled && pressCss.pressed, style]}>{children}</Animated.View>
    </Pressable>
  );
}

// ---------- Tarjetas ----------

const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderCurve: 'continuous',
  padding: spacing.xl,
  gap: spacing.md,
  boxShadow: shadows.card,
};

/** Tarjeta sobre el papel. Con `onPress` se vuelve tocable (con feedback de presión). */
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
  /** Resalta algo pendiente o con problema: filete de color a la izquierda. */
  tone?: Tone;
  accessibilityHint?: string;
}) {
  const s = [cardStyle, tone ? { borderLeftWidth: 3, borderLeftColor: toneColors[tone].fg } : null, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <PressableScale onPress={onPress} style={s} accessibilityHint={accessibilityHint}>
      {children}
    </PressableScale>
  );
}

/**
 * Tarjeta destacada en vino con la cifra principal de la pantalla
 * (venta del día, total a cobrar, ganancia, total a pedir).
 */
export function HeroCard({
  label,
  value,
  caption,
  valueTone,
  children,
}: {
  label: string;
  value: string;
  caption?: string;
  /** Para la ganancia: el valor se tiñe si es negativo. */
  valueTone?: 'negative';
  /** Pie opcional (p. ej. mini estadísticas) separado por un filete dorado. */
  children?: ReactNode;
}) {
  return (
    <View
      style={{
        backgroundColor: colors.primaryPressed,
        experimental_backgroundImage: heroGradient,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        padding: spacing.xxl,
        gap: spacing.xs,
        boxShadow: shadows.hero,
        overflow: 'hidden',
      }}
    >
      <AppText variant="overline" style={{ color: colors.goldOnPrimary }}>
        {label}
      </AppText>
      <AppText
        variant="amountHero"
        selectable
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{ color: valueTone === 'negative' ? colors.goldOnPrimary : colors.onPrimary }}
      >
        {value}
      </AppText>
      {caption ? (
        <AppText variant="subhead" style={{ color: colors.onPrimaryMuted }}>
          {caption}
        </AppText>
      ) : null}
      {children ? (
        <>
          <View style={{ height: 1, backgroundColor: colors.goldOnPrimary, opacity: 0.35, marginVertical: spacing.md }} />
          {children}
        </>
      ) : null}
    </View>
  );
}

/** Mini estadística para el pie de la HeroCard. */
export function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: spacing.xxs }}>
      <AppText variant="caption" style={{ color: colors.onPrimaryMuted }}>
        {label}
      </AppText>
      <AppText variant="amount" selectable style={{ color: colors.onPrimary }}>
        {value}
      </AppText>
    </View>
  );
}

/**
 * Fila de lista: insignia a la izquierda, título, valor en serif a la derecha y
 * detalles debajo (children). Se usa en bodega, ventas, recepciones y productos.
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
  /** Normalmente un <IconBadge />. */
  leading?: ReactNode;
  onPress?: () => void;
  tone?: Tone;
  accessibilityHint?: string;
  children?: ReactNode;
}) {
  return (
    <Card onPress={onPress} tone={tone} accessibilityHint={accessibilityHint} style={{ padding: spacing.lg, gap: spacing.xs }}>
      <Row style={{ gap: spacing.md, alignItems: 'flex-start' }}>
        {leading}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Row style={{ alignItems: 'baseline' }}>
            <AppText variant="headline" style={{ flex: 1 }} numberOfLines={2}>
              {title}
            </AppText>
            {value ? (
              <AppText variant="amount" selectable style={valueTone ? { color: toneColors[valueTone].fg } : undefined}>
                {value}
              </AppText>
            ) : null}
          </Row>
          {children}
        </View>
        {onPress ? (
          <View style={{ alignSelf: 'center' }}>
            <Icon name="chevronRight" color={colors.placeholder} size={14} />
          </View>
        ) : null}
      </Row>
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

/** Renglón del libro: etiqueta · · · · · · valor (con línea guía de puntos). */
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
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs, minHeight: 28 }}>
      <AppText variant={strong ? 'headline' : 'callout'} style={{ flexShrink: 1, color: strong ? colors.text : colors.muted }}>
        {label}
      </AppText>
      <Text
        style={[type.leader, { flex: 1, minWidth: spacing.lg }]}
        numberOfLines={1}
        ellipsizeMode="clip"
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {LEADER}
      </Text>
      <AppText variant={strong ? 'amountLarge' : 'amount'} selectable style={tone ? { color: toneColors[tone].fg } : undefined}>
        {value}
      </AppText>
    </View>
  );
}

const LEADER = '.'.repeat(160);

// ---------- Botones y entradas ----------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const buttonVariants: Record<ButtonVariant, { bg: string; fg: string; border?: string; shadow?: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary, shadow: shadows.button },
  secondary: { bg: colors.card, fg: colors.primary, border: colors.primary },
  ghost: { bg: 'transparent', fg: colors.primary },
  danger: { bg: colors.danger, fg: colors.onPrimary, shadow: shadows.button },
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
          minHeight: touchTarget + 6,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: v.bg,
          borderWidth: v.border ? 1.5 : 0,
          borderColor: v.border,
          boxShadow: isDisabled ? undefined : v.shadow,
          paddingHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: isDisabled ? 0.45 : 1,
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
    <View style={{ gap: spacing.sm }}>
      <AppText variant="overline">{label}</AppText>
      <TextInput
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={label}
        {...input}
        style={[
          type.input,
          {
            minHeight: touchTarget + 6,
            borderWidth: 1,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            paddingHorizontal: spacing.lg,
            backgroundColor: disabled ? colors.inputDisabled : colors.input,
            color: disabled ? colors.muted : colors.text,
          },
          input.multiline ? { minHeight: 96, paddingTop: spacing.md, textAlignVertical: 'top' } : null,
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
              paddingHorizontal: spacing.lg,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : colors.card,
              boxShadow: selected ? shadows.button : undefined,
            }}
          >
            <AppText variant="chip" style={{ color: selected ? colors.onPrimary : colors.text }}>
              {o.label}
            </AppText>
            {o.badge ? (
              <AppText variant="caption" style={{ color: selected ? colors.onPrimaryMuted : colors.muted }}>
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
        gap: spacing.md,
        alignItems: 'flex-start',
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: t.bg,
        borderLeftWidth: 3,
        borderLeftColor: t.fg,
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
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md, backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="subhead">{message}</AppText>
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: spacing.xxl, gap: spacing.md }}>
      <IconBadge name="danger" tone="danger" size={56} />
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
    <Card style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
      <IconBadge name={icon} tone="gold" size={56} />
      <AppText variant="title" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      <AppText variant="subhead" style={{ textAlign: 'center' }}>
        {message}
      </AppText>
      {action}
    </Card>
  );
}
