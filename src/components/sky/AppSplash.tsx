import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { LogoMark, Wordmark } from '@/components/sky/Logo';
import { Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';

const MIN_MS = 3000; // splash selalu tampil minimal segini
const MAX_MS = 8000; // jangan menunggu selamanya kalau offline
const STEP_LABEL = (p: number) =>
  p < 25 ? 'Menyiapkan peta…' : p < 50 ? 'Menghubungkan Firebase…' : p < 75 ? 'Memeriksa akun…' : p < 100 ? 'Menyiapkan data…' : 'Siap terbang';

/**
 * Splash dengan persentase loading 0–100%.
 * Maju sampai 92% secara halus, lalu menunggu `ready` (login & data akun termuat) baru ke 100%.
 */
export default function AppSplash({ ready, onFinish }: { ready: boolean; onFinish: () => void }) {
  const logo = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [pct, setPct] = useState(0);
  const start = useRef(Date.now());
  const readyRef = useRef(ready);
  const closing = useRef(false);

  useEffect(() => {
    readyRef.current = ready;
  }, [ready]);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })).start();
    Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true })).start();

    const id = setInterval(() => {
      const elapsed = Date.now() - start.current;
      const canFinish = (readyRef.current && elapsed >= MIN_MS) || elapsed >= MAX_MS;
      setPct((p) => {
        const target = canFinish ? 100 : 92;
        if (p >= target) return p;
        const step = p < 60 ? 1.6 : p < 85 ? 0.9 : canFinish ? 2 : 0.35;
        return Math.min(target, p + step);
      });
    }, 30);
    return () => clearInterval(id);
  }, [logo, spin, pulse, text]);

  const shown = Math.round(pct);

  useEffect(() => {
    if (shown < 100 || closing.current) return;
    closing.current = true;
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start(onFinish);
    }, 250);
    return () => clearTimeout(t);
  }, [shown, fade, onFinish]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const pScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.9] });
  const pOp = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0] });
  const scale = logo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <LinearGradient colors={['#12361F', '#0A1710', C.bg]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <View style={styles.logoBox}>
          <Animated.View style={[styles.pulse, { opacity: pOp, transform: [{ scale: pScale }] }]} />
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
            <Svg width={190} height={190} viewBox="0 0 190 190">
              <Circle cx={95} cy={95} r={90} stroke={C.lime} strokeOpacity={0.4} strokeWidth={1} strokeDasharray="2 9" strokeLinecap="round" fill="none" />
              <Circle cx={95} cy={5} r={3.5} fill={C.lime} />
            </Svg>
          </Animated.View>
          <Animated.View style={{ opacity: logo, transform: [{ scale }] }}>
            <LogoMark size={112} />
          </Animated.View>
        </View>

        <Animated.View
          style={{
            alignItems: 'center', marginTop: 28, opacity: text,
            transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
          }}>
          <Wordmark size={34} tagline />
        </Animated.View>
      </View>

      <View style={styles.bottom}>
        <Txt weight="display" size={30}>{shown}<Txt weight="display" size={16} color={C.sub}>%</Txt></Txt>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
        <Txt size={12} color={C.sub} style={{ marginTop: 12 }}>{STEP_LABEL(shown)}</Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logoBox: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: C.lime },
  bottom: { alignItems: 'center', paddingBottom: 64, gap: 12 },
  track: { width: 200, height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 4, backgroundColor: C.lime },
});
