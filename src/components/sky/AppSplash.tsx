import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { LogoMark, Wordmark } from '@/components/sky/Logo';
import { Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';

const STEPS = ['Menyiapkan peta…', 'Menghubungkan Firebase…', 'Mengecek cuaca & GPS…', 'Siap terbang'];
const MIN_MS = 2800; // durasi minimum splash
const MAX_MS = 6000; // jangan nunggu selamanya kalau offline

/**
 * Splash animasi logo — tampil sebelum aplikasi siap.
 * `ready` = data awal (settings Firebase) sudah dimuat.
 */
export default function AppSplash({ ready, onFinish }: { ready: boolean; onFinish: () => void }) {
  const logo = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [step, setStep] = useState(0);
  const [minDone, setMinDone] = useState(false);
  const [maxDone, setMaxDone] = useState(false);
  const closing = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 550, useNativeDriver: true }),
    ]).start();
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }),
    ).start();
    Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ).start();
    Animated.timing(bar, { toValue: 1, duration: MIN_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();

    const ids = [
      setTimeout(() => setStep(1), 700),
      setTimeout(() => setStep(2), 1500),
      setTimeout(() => setStep(3), 2300),
      setTimeout(() => setMinDone(true), MIN_MS),
      setTimeout(() => setMaxDone(true), MAX_MS),
    ];
    return () => ids.forEach(clearTimeout);
  }, [logo, spin, pulse, text, bar]);

  useEffect(() => {
    if (closing.current || !((ready && minDone) || maxDone)) return;
    closing.current = true;
    Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start(onFinish);
  }, [ready, minDone, maxDone, fade, onFinish]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const pScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.9] });
  const pOp = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });
  const scale = logo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const barW = bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <LinearGradient colors={['#12361F', '#0A1710', C.bg]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <View style={styles.logoBox}>
          <Animated.View style={[styles.pulse, { opacity: pOp, transform: [{ scale: pScale }] }]} />
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
            <Svg width={190} height={190} viewBox="0 0 190 190">
              <Circle
                cx={95} cy={95} r={90} stroke={C.lime} strokeOpacity={0.55} strokeWidth={1.5}
                strokeDasharray="4 10" fill="none"
              />
              <Circle cx={95} cy={5} r={4} fill={C.lime} />
            </Svg>
          </Animated.View>
          <Animated.View style={{ opacity: logo, transform: [{ scale }] }}>
            <LogoMark size={104} />
          </Animated.View>
        </View>

        <Animated.View
          style={{
            alignItems: 'center', marginTop: 28, opacity: text,
            transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
          }}>
          <Wordmark size={38} />
          <Txt size={12} color={C.sub} style={{ letterSpacing: 3, marginTop: 6 }}>PLAN · FLY · VERIFY</Txt>
        </Animated.View>
      </View>

      <View style={styles.bottom}>
        <Txt size={12} color={C.sub} style={{ marginBottom: 10 }}>{STEPS[step]}</Txt>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { width: barW }]} />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logoBox: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center' },
  pulse: {
    position: 'absolute', width: 110, height: 110, borderRadius: 55,
    borderWidth: 2, borderColor: C.lime,
  },
  bottom: { alignItems: 'center', paddingBottom: 64 },
  track: { width: 180, height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 4, backgroundColor: C.lime },
});
