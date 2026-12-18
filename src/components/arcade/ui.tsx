// Базові компоненти «Arcade UI»: текст, кнопки, картки-«стіни лабіринту»,
// чипи, поля, заголовки й декор (балки, доріжки з точок).
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { PixelIcon, type IconName } from './pixel';
import { C, F } from './theme';

// ---------- Текст ----------
type Variant = 'title' | 'h' | 'label' | 'tiny' | 'body' | 'bold' | 'small';

const TEXT: Record<Variant, TextStyle> = {
  // Увесь текст — Unbounded; піксельний шрифт лишається тільки в логотипі.
  title: { fontFamily: F.display, fontSize: 22, lineHeight: 28, color: C.yellow },
  h: { fontFamily: F.display, fontSize: 16, lineHeight: 22, color: C.text },
  label: { fontFamily: F.bodyBold, fontSize: 12, lineHeight: 17, color: C.cyan, letterSpacing: 1 },
  tiny: { fontFamily: F.bodyBold, fontSize: 10, lineHeight: 14, color: C.muted, letterSpacing: 0.8 },
  body: { fontFamily: F.body, fontSize: 14, lineHeight: 21, color: C.text },
  bold: { fontFamily: F.bodyBold, fontSize: 14, lineHeight: 21, color: C.text },
  small: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.muted },
};

export function T({ v = 'body', color, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[TEXT[v], color ? { color } : null, style]} />;
}

// ---------- Кнопки ----------
type ButtonVariant = 'primary' | 'outline' | 'cyan' | 'danger' | 'pink';

const BUTTON: Record<ButtonVariant, { bg: string; border: string; text: string; shadow: string | null }> = {
  primary: { bg: C.yellow, border: C.black, text: C.black, shadow: '#9C7F00' },
  cyan: { bg: C.cyan, border: C.black, text: C.black, shadow: '#14909C' },
  pink: { bg: C.pink, border: C.black, text: C.black, shadow: '#A4467F' },
  outline: { bg: 'transparent', border: C.cyan, text: C.text, shadow: null },
  danger: { bg: 'transparent', border: C.red, text: C.red, shadow: null },
};

type ButtonProps = {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Колір рамки для outline-кнопки (за замовчуванням блакитний). */
  color?: string;
};

export function PixelButton({ title, onPress, icon, variant = 'primary', disabled, loading, small, style, accessibilityLabel, color }: ButtonProps) {
  const base = BUTTON[variant];
  const s = variant === 'outline' && color ? { ...base, border: color } : base;
  const iconColor = variant === 'outline' ? (color ?? C.cyan) : s.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        {
          backgroundColor: s.bg,
          borderColor: s.border,
          borderWidth: s.shadow ? 2 : 3,
          borderBottomWidth: s.shadow ? 6 : 3,
          borderRightWidth: s.shadow ? 5 : 3,
          borderBottomColor: s.shadow ?? s.border,
          borderRightColor: s.shadow ?? s.border,
          opacity: disabled ? 0.5 : 1,
          // Завжди один і той самий масив: перемикання між масивом і undefined ламає RN.
          transform: [{ translateY: pressed && s.shadow ? 2 : 0 }],
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={s.text} /> : icon ? <PixelIcon name={icon} color={iconColor} size={small ? 14 : 18} /> : null}
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: s.text }]} numberOfLines={1}>{title}</Text>
    </Pressable>
  );
}

// Квадратна кнопка-іконка (назад, налаштування, +/−).
export function IconButton({ icon, onPress, color = C.yellow, border = C.blue, size = 44, label, filled }: {
  icon: IconName; onPress?: () => void; color?: string; border?: string; size?: number; label: string; filled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderColor: border, backgroundColor: filled ? border : C.panelDeep, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <PixelIcon name={icon} color={color} size={Math.round(size * 0.45)} />
    </Pressable>
  );
}

// ---------- Картка «стіна лабіринту» (подвійна рамка) ----------
export function Panel({ children, color = C.blue, style, inner, onPress, accessibilityLabel }: {
  children: ReactNode; color?: string; style?: StyleProp<ViewStyle>; inner?: StyleProp<ViewStyle>;
  onPress?: () => void; accessibilityLabel?: string;
}) {
  const body = (
    <View style={[styles.panelInner, { borderColor: color }, inner]}>{children}</View>
  );
  if (!onPress) return <View style={[styles.panelOuter, { borderColor: color }, style]}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.panelOuter, { borderColor: color, opacity: pressed ? 0.8 : 1 }, style]}
    >
      {body}
    </Pressable>
  );
}

// ---------- Чипи й статуси ----------
export function Chip({ label, active, onPress, color = C.yellow }: { label: string; active?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected: !!active } : undefined}
      style={[styles.chip, active ? { backgroundColor: color, borderColor: color } : { borderColor: C.blue }]}
    >
      <Text style={[styles.chipText, { color: active ? C.black : C.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, color = C.yellow, filled }: { label: string; color?: string; filled?: boolean }) {
  return (
    <View style={[styles.tag, { borderColor: color, backgroundColor: filled ? color : 'transparent' }]}>
      <Text style={[styles.tagText, { color: filled ? C.black : color }]}>{label}</Text>
    </View>
  );
}

// ---------- Поле вводу ----------
export function PixelInput({ label, icon, error, style, ...rest }: TextInputProps & { label?: string; icon?: IconName; error?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      {label ? <T v="label" style={{ marginBottom: 8 }}>{label}</T> : null}
      <View style={[styles.input, { borderColor: error ? C.red : C.blue }]}>
        {icon ? <PixelIcon name={icon} color={C.cyan} size={18} /> : null}
        <TextInput placeholderTextColor={C.dim} {...rest} style={styles.inputText} />
      </View>
      {error ? <T v="small" color={C.red} style={{ marginTop: 6 }}>{error}</T> : null}
    </View>
  );
}

// ---------- Заголовок екрана ----------
export function ScreenHeader({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      {back ? <IconButton icon="back" label="Назад" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} /> : null}
      <View style={{ flex: 1 }}>
        <T v="title" numberOfLines={2}>{title}</T>
        {subtitle ? <T v="small" style={{ marginTop: 4 }}>{subtitle}</T> : null}
      </View>
      {right}
    </View>
  );
}

// ---------- Аватар-квадрат з ініціалами ----------
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';
}

export function Avatar({ name, url, color = C.yellow, size = 48 }: { name: string; url?: string | null; color?: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, backgroundColor: color }]}>
      {url
        ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} />
        : <Text style={{ fontFamily: F.display, fontSize: Math.max(9, Math.round(size / 4.2)), color: C.black }}>{initials(name)}</Text>}
    </View>
  );
}

// ---------- Декор ----------
export function Girder({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.girder, style]} accessible={false}>
      {Array.from({ length: 40 }, (_, i) => <View key={i} style={styles.girderTick} />)}
    </View>
  );
}

export function DotTrail({ count = 14, active, style }: { count?: number; active?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.dots, style]} accessible={false}>
      {Array.from({ length: count }, (_, i) => {
        const big = active === undefined ? i === 0 || i === count - 1 : i === active;
        return <View key={i} style={{ width: big ? 10 : 5, height: big ? 10 : 5, backgroundColor: C.yellow }} />;
      })}
    </View>
  );
}

export function DottedLine({ color = C.blue, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.dotted, style]} accessible={false}>
      {Array.from({ length: 48 }, (_, i) => <View key={i} style={{ width: 3, height: 3, backgroundColor: color }} />)}
    </View>
  );
}

// Сегментна шкала (заряд дружби, рівень).
export function Segments({ value, count = 10, colors, height = 14 }: { value: number; count?: number; colors?: string[]; height?: number }) {
  const filled = Math.round(Math.max(0, Math.min(1, value)) * count);
  const palette = colors ?? [C.red, C.red, C.orange, C.orange, C.orange, C.yellow, C.yellow, C.yellow, C.green, C.green];
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={`${Math.round(value * 100)}%`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flex: 1, height, backgroundColor: i < filled ? palette[Math.min(i, palette.length - 1)] : '#24245A' }} />
      ))}
    </View>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <PixelIcon name={icon} color={C.cyan} size={36} />
      <T v="h" color={C.yellow} style={{ textAlign: 'center' }}>{title}</T>
      {text ? <T v="small" style={{ textAlign: 'center' }}>{text}</T> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 4,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  buttonText: { fontFamily: F.display, fontSize: 14, lineHeight: 19, letterSpacing: 1 },
  buttonTextSmall: { fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
  iconButton: { borderWidth: 3, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  panelOuter: { borderWidth: 2, borderRadius: 12, padding: 3 },
  panelInner: { borderWidth: 2, borderRadius: 8, padding: 14, backgroundColor: C.panel },
  chip: { borderWidth: 2, borderRadius: 3, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  chipText: { fontFamily: F.bodyBold, fontSize: 12 },
  tag: { borderWidth: 2, paddingHorizontal: 7, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontFamily: F.bodyBold, fontSize: 10, lineHeight: 14, letterSpacing: 0.5 },
  input: {
    borderWidth: 3, borderRadius: 3, backgroundColor: C.panelDeep, minHeight: 52,
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14,
  },
  inputText: { flex: 1, color: C.text, fontFamily: F.body, fontSize: 15, paddingVertical: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  avatar: {
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#00000066',
  },
  girder: {
    height: 10, backgroundColor: C.girder, flexDirection: 'row', justifyContent: 'space-between',
    overflow: 'hidden', borderTopWidth: 2, borderTopColor: '#FF7A5C', borderBottomWidth: 2, borderBottomColor: '#7A2219',
  },
  girderTick: { width: 2, height: 6, backgroundColor: '#7A2219', transform: [{ skewX: '-30deg' }] },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dotted: { flexDirection: 'row', justifyContent: 'space-between', overflow: 'hidden' },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 30, paddingHorizontal: 20 },
});
