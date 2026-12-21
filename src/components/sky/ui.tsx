import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, F, TAB_H } from '@/constants/sky';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export { MaterialCommunityIcons as Icon };
export type { IconName };

/* ───────── Teks ───────── */
export function Txt({
  size = 14, weight = 'reg', color = C.text, style, ...rest
}: TextProps & { size?: number; weight?: keyof typeof F; color?: string }) {
  return <Text {...rest} style={[{ fontFamily: F[weight], fontSize: size, color }, style]} />;
}

/* ───────── Layar dengan background gradient ───────── */
export function Screen({
  children, scroll = true, contentStyle, scrollEnabled = true,
}: { children: ReactNode; scroll?: boolean; contentStyle?: StyleProp<ViewStyle>; scrollEnabled?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient
        colors={['#10301F', '#0A1710', C.bg]}
        locations={[0, 0.35, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            scrollEnabled={scrollEnabled}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              { paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: TAB_H + 36, gap: 14 },
              contentStyle,
            ]}>
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

export function Glass({
  children, style, pad = 16,
}: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) {
  return (
    <View
      style={[
        {
          backgroundColor: C.card, borderColor: C.border, borderWidth: 1,
          borderRadius: 24, padding: pad, overflow: 'hidden',
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Txt weight="semi" size={16}>{title}</Txt>
      {right}
    </View>
  );
}

export function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1 }}>
        <Txt weight="bold" size={26}>{title}</Txt>
        {subtitle ? <Txt color={C.sub} size={13}>{subtitle}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

/* ───────── Tombol ───────── */
export function Btn({
  label, icon, onPress, variant = 'primary', small, disabled, loading, style,
}: {
  label: string; icon?: IconName; onPress?: () => void;
  variant?: 'primary' | 'ghost' | 'danger'; small?: boolean; disabled?: boolean;
  loading?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = variant === 'primary' ? C.lime : variant === 'danger' ? 'rgba(255,92,92,0.16)' : 'rgba(255,255,255,0.08)';
  const fg = variant === 'primary' ? '#0A1408' : variant === 'danger' ? C.red : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg, borderRadius: 16, paddingVertical: small ? 9 : 14,
          paddingHorizontal: small ? 14 : 18, flexDirection: 'row', alignItems: 'center',
          justifyContent: 'center', gap: 8, opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
          borderWidth: variant === 'ghost' ? 1 : 0, borderColor: C.border,
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon ? (
        <MaterialCommunityIcons name={icon} size={small ? 16 : 19} color={fg} />
      ) : null}
      <Txt weight="semi" size={small ? 12 : 14} color={fg}>{label}</Txt>
    </Pressable>
  );
}

export function IconBtn({
  icon, onPress, active, color, size = 20,
}: { icon: IconName; onPress?: () => void; active?: boolean; color?: string; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: active ? C.lime : 'rgba(10,18,13,0.82)',
        borderWidth: 1, borderColor: active ? C.lime : C.border, opacity: pressed ? 0.7 : 1,
      })}>
      <MaterialCommunityIcons name={icon} size={size} color={color ?? (active ? '#0A1408' : C.text)} />
    </Pressable>
  );
}

export function Chip({
  label, active, onPress, icon, color,
}: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; color?: string }) {
  const c = color ?? C.lime;
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8,
        borderRadius: 999, backgroundColor: active ? c : 'rgba(255,255,255,0.07)',
        borderWidth: 1, borderColor: active ? c : C.border,
      }}>
      {icon ? <MaterialCommunityIcons name={icon} size={15} color={active ? '#0A1408' : C.sub} /> : null}
      <Txt size={12} weight="med" color={active ? '#0A1408' : C.sub}>{label}</Txt>
    </Pressable>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: color + '26', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Txt size={11} weight="semi" color={color}>{label}</Txt>
    </View>
  );
}

/* ───────── Stat & Stepper ───────── */
export function Stat({
  label, value, unit, icon, color = C.lime,
}: { label: string; value: string | number; unit?: string; icon?: IconName; color?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        {icon ? <MaterialCommunityIcons name={icon} size={13} color={color} /> : null}
        <Txt size={11} color={C.sub} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</Txt>
      </View>
      <Txt weight="bold" size={19} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
        {unit ? <Txt size={11} color={C.sub}> {unit}</Txt> : null}
      </Txt>
    </View>
  );
}

/** Bagian bernomor (alur langkah 1-2-3…) */
export function Step({
  n, title, done, right, children,
}: { n: number; title: string; done?: boolean; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
            backgroundColor: done ? C.lime : 'rgba(255,255,255,0.1)',
          }}>
          {done ? (
            <MaterialCommunityIcons name="check" size={16} color="#0A1408" />
          ) : (
            <Txt size={12} weight="bold" color={C.sub}>{n}</Txt>
          )}
        </View>
        <Txt weight="semi" size={16} style={{ flex: 1 }}>{title}</Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

/** Bar aksi melayang di atas tab bar */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        position: 'absolute', left: 12, right: 12, bottom: TAB_H + 4, borderRadius: 22, padding: 10,
        flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(10,18,13,0.96)',
        borderWidth: 1, borderColor: C.border,
      }}>
      {children}
    </View>
  );
}

export function Stepper({
  label, value, unit, onChange, min, max, step, wrap,
}: {
  label: string; value: number; unit: string; onChange: (v: number) => void;
  min: number; max: number; step: number; wrap?: boolean;
}) {
  const dec = () => onChange(value - step < min ? (wrap ? max : min) : value - step);
  const inc = () => onChange(value + step > max ? (wrap ? min : max) : value + step);
  const Btn2 = ({ icon, onPress }: { icon: IconName; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 32, height: 32, borderRadius: 10, backgroundColor: pressed ? C.limeDim : 'rgba(255,255,255,0.08)',
        alignItems: 'center', justifyContent: 'center',
      })}>
      <MaterialCommunityIcons name={icon} size={18} color={C.lime} />
    </Pressable>
  );
  return (
    <View
      style={{
        flexGrow: 1, flexBasis: '47%', backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 16, padding: 10, borderWidth: 1, borderColor: C.border,
      }}>
      <Txt size={11} color={C.sub}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <Btn2 icon="minus" onPress={dec} />
        <Txt weight="bold" size={17}>
          {Number.isInteger(value) ? value : value.toFixed(1)}
          <Txt size={11} color={C.sub}> {unit}</Txt>
        </Txt>
        <Btn2 icon="plus" onPress={inc} />
      </View>
    </View>
  );
}

/* ───────── Ring progress ───────── */
export function Ring({
  size = 84, stroke = 8, pct, color = C.lime, children,
}: { size?: number; stroke?: number; pct: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={`${circ}`} strokeDashoffset={circ * (1 - v / 100)}
        />
      </Svg>
      {children}
    </View>
  );
}

/* ───────── Toast ───────── */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; color: string } | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string, color: string = C.lime) => {
    setMsg({ text, color });
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setMsg(null));
    }, 2400);
  }, [op]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const node = msg ? (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: 60, alignSelf: 'center', opacity: op, zIndex: 99,
        backgroundColor: '#0E1A13', borderColor: msg.color, borderWidth: 1, borderRadius: 999,
        paddingHorizontal: 18, paddingVertical: 10, maxWidth: '88%',
      }}>
      <Txt size={13} weight="med" color={msg.color}>{msg.text}</Txt>
    </Animated.View>
  ) : null;

  return { show, node };
}
