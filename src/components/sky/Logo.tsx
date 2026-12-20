import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { View } from 'react-native';

import { C } from '@/constants/sky';
import { Txt } from '@/components/sky/ui';

/** Logo SkyGrid: drone quad-rotor dengan lensa di tengah */
export function LogoMark({ size = 64 }: { size?: number }) {
  const rotors: [number, number][] = [[22, 22], [78, 22], [22, 78], [78, 78]];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {rotors.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={15} stroke={C.lime} strokeWidth={4.5} fill="none" />
      ))}
      {rotors.map(([x, y], i) => (
        <Line
          key={`a${i}`}
          x1={x + (x < 50 ? 10.6 : -10.6)} y1={y + (y < 50 ? 10.6 : -10.6)}
          x2={x < 50 ? 41 : 59} y2={y < 50 ? 41 : 59}
          stroke={C.text} strokeWidth={5.5} strokeLinecap="round"
        />
      ))}
      <Rect x={37} y={37} width={26} height={26} rx={9} fill={C.lime} />
      <Circle cx={50} cy={50} r={6.5} fill={C.bg} />
      <Circle cx={50} cy={50} r={2.4} fill={C.lime} />
    </Svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Txt weight="bold" size={size} style={{ letterSpacing: -0.5 }}>Sky</Txt>
      <Txt weight="bold" size={size} color={C.lime} style={{ letterSpacing: -0.5 }}>Grid</Txt>
    </View>
  );
}
