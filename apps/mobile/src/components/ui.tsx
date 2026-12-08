import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, type as T, useTheme } from '@/theme/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

export function Screen({ children, scroll = true, padded = true, header, bottomInset = true, contentStyle }: {
  children: React.ReactNode; scroll?: boolean; padded?: boolean; header?: React.ReactNode; bottomInset?: boolean; contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner = [{ paddingHorizontal: padded ? space(5) : 0, paddingTop: header ? space(2) : insets.top + space(3), paddingBottom: bottomInset ? insets.bottom + 110 : insets.bottom + space(6) }, contentStyle];
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <LinearGradient colors={t.heroGradient} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.5 }} />
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </View>
  );
}

export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space(2), paddingHorizontal: space(4), paddingBottom: space(2), flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={12} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')))} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface }}>
        <Ionicons name="chevron-back" size={22} color={t.text} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[T.h2, { color: t.text }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={[T.small, { color: t.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Txt({ children, v = 'body', color, style, center, numberOfLines }: { children: React.ReactNode; v?: keyof typeof T; color?: 'muted' | 'faint' | 'primary' | 'gold' | 'success' | 'danger' | string; style?: StyleProp<TextStyle>; center?: boolean; numberOfLines?: number }) {
  const t = useTheme();
  const c = color === 'muted' ? t.textMuted : color === 'faint' ? t.textFaint : color === 'primary' ? t.primary : color === 'gold' ? t.gold : color === 'success' ? t.success : color === 'danger' ? t.danger : color ?? t.text;
  return <Text numberOfLines={numberOfLines} maxFontSizeMultiplier={1.6} style={[T[v], { color: c }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

export function Card({ children, style, onPress, accessibilityLabel, highlight }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string; highlight?: boolean }) {
  const t = useTheme();
  const base: StyleProp<ViewStyle> = [{ backgroundColor: t.surface, borderColor: highlight ? t.primary : t.border, borderWidth: 1, borderRadius: radius.lg, padding: space(4) }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style, accessibilityHint }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'gold' | 'danger'; icon?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityHint?: string;
}) {
  const t = useTheme();
  const textColor = variant === 'gold' ? '#1B1405' : variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? t.danger : t.text;
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), paddingVertical: 15, paddingHorizontal: space(5) }}>
      {loading ? <ActivityIndicator color={textColor} /> : icon ? <Ionicons name={icon} size={18} color={textColor} /> : null}
      <Text style={[T.h3, { color: textColor }]}>{label}</Text>
    </View>
  );
  const gradient = variant === 'primary' ? t.gradient : variant === 'gold' ? t.goldGradient : null;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled: !!disabled || !!loading }}
      disabled={disabled || loading}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ borderRadius: radius.pill, overflow: 'hidden', opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, !gradient && { borderWidth: 1, borderColor: variant === 'ghost' ? 'transparent' : variant === 'danger' ? t.danger : t.border, backgroundColor: variant === 'secondary' ? t.surface : 'transparent' }, style]}
    >
      {gradient ? <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>{content}</LinearGradient> : content}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon, small }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; small?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : 'text'} accessibilityState={{ selected: !!selected }} accessibilityLabel={label} onPress={onPress ? () => { tap(); onPress(); } : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: small ? 10 : 14, paddingVertical: small ? 5 : 9, borderRadius: radius.pill, borderWidth: 1, borderColor: selected ? t.primary : t.border, backgroundColor: selected ? t.primarySoft : t.surface }}>
      {icon ? <Ionicons name={icon} size={small ? 12 : 14} color={selected ? t.primary : t.textMuted} /> : null}
      <Text style={[small ? T.tiny : T.small, { color: selected ? t.text : t.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }} style={{ height, borderRadius: height, backgroundColor: t.surfaceStrong, overflow: 'hidden' }}>
      <LinearGradient colors={color ? [color, color] : t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct * 100}%`, height: '100%', borderRadius: height }} />
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space(6), marginBottom: space(3) }}>
      <Text style={[T.h2, { color: t.text }]} accessibilityRole="header">{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onAction}><Text style={[T.small, { color: t.primary }]}>{action}</Text></Pressable>
      ) : action ? <Text style={[T.small, { color: t.textMuted }]}>{action}</Text> : null}
    </View>
  );
}

export function ListRow({ icon, title, subtitle, onPress, right, danger }: { icon?: IconName; title: string; subtitle?: string; onPress?: () => void; right?: React.ReactNode; danger?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={title} disabled={!onPress} onPress={onPress ? () => { tap(); onPress(); } : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3.5), paddingHorizontal: space(4), opacity: pressed ? 0.7 : 1 })}>
      {icon ? <View style={{ width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? 'rgba(248,113,113,0.12)' : t.primarySoft }}><Ionicons name={icon} size={17} color={danger ? t.danger : t.primary} /></View> : null}
      <View style={{ flex: 1 }}>
        <Text style={[T.h3, { color: danger ? t.danger : t.text }]}>{title}</Text>
        {subtitle ? <Text style={[T.small, { color: t.textMuted, marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={t.textFaint} /> : null)}
    </Pressable>
  );
}

export function Divider() { const t = useTheme(); return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginHorizontal: space(4) }} />; }

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, marginBottom: space(3) }}>
      <Text style={[T.small, { color: t.textMuted }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.textFaint} {...props}
        style={[{ borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, color: t.text, borderRadius: radius.md, paddingHorizontal: space(4), paddingVertical: 13, fontSize: 16 }, props.style]} />
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: t.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: t.border }}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: sel }} onPress={() => { tap(); onChange(o.value); }} style={{ flex: 1, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: sel ? t.primary : 'transparent', alignItems: 'center' }}>
            <Text style={[T.small, { color: sel ? '#fff' : t.textMuted }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function IconBadge({ icon, color, size = 40 }: { icon: IconName; color?: string; size?: number }) {
  const t = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 3, alignItems: 'center', justifyContent: 'center', backgroundColor: t.primarySoft }}><Ionicons name={icon} size={size * 0.48} color={color ?? t.primary} /></View>;
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: space(2), paddingVertical: space(7) }}>
      <IconBadge icon={icon} size={48} />
      <Txt v="h3" center>{title}</Txt>
      <Txt color="muted" center>{body}</Txt>
      {action && onAction ? <Button label={action} onPress={onAction} variant="secondary" style={{ marginTop: space(2) }} /> : null}
    </Card>
  );
}

export function Stepper({ value, onChange, min, max, step = 1, suffix }: { value: number; onChange: (n: number) => void; min: number; max: number; step?: number; suffix?: string }) {
  const t = useTheme();
  const btn = (icon: IconName, next: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={next < min || next > max} onPress={() => { tap(); onChange(next); }} hitSlop={6}
      style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surfaceStrong, opacity: next < min || next > max ? 0.4 : 1 }}>
      <Ionicons name={icon} size={18} color={t.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      {btn('remove', Math.round((value - step) * 100) / 100, 'Decrease')}
      <Text style={[T.h3, { color: t.text, minWidth: 56, textAlign: 'center' }]} accessibilityLiveRegion="polite">{value}{suffix ?? ''}</Text>
      {btn('add', Math.round((value + step) * 100) / 100, 'Increase')}
    </View>
  );
}
