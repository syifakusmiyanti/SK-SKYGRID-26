import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';

/**
 * Logo SkyGrid — bingkai survey (4 siku) + jalur terbang berbentuk "S"
 * (pola lawnmower: lurus → putar balik → lurus), titik awal terisi & titik akhir berongga.
 */
export function LogoMark({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path
        d="M8 28V8H28 M72 8H92V28 M92 72V92H72 M28 92H8V72"
        stroke={C.lime} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" fill="none"
      />
      <Path
        d="M70 33H34A9 9 0 0 0 34 51H66A9 9 0 0 1 66 69H30"
        stroke={C.text} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" fill="none"
      />
      <Circle cx={70} cy={33} r={6} fill={C.lime} />
      <Circle cx={30} cy={69} r={6} fill={C.bg} stroke={C.lime} strokeWidth={3.5} />
    </Svg>
  );
}

/** SKY putih + GRID lime, huruf lebar (Unbounded) */
export function Wordmark({ size = 24, tagline }: { size?: number; tagline?: boolean }) {
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <Txt weight="display" size={size} style={{ letterSpacing: size * 0.04 }}>SKY</Txt>
        <Txt weight="display" size={size} color={C.lime} style={{ letterSpacing: size * 0.04 }}>GRID</Txt>
      </View>
      {tagline ? (
        <Txt size={Math.max(9, size * 0.34)} color={C.sub} weight="med" style={{ letterSpacing: size * 0.18, marginTop: 4 }}>
          AERIAL SURVEY SUITE
        </Txt>
      ) : null}
    </View>
  );
}
