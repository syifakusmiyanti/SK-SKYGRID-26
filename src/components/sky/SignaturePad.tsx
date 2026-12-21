import { useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon, Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';

export interface Signature {
  d: string; // path SVG
  w: number;
  h: number;
}

const HEIGHT = 150;

/** Kotak tanda tangan (gambar dengan jari). Disimpan sebagai path SVG ringkas. */
export default function SignaturePad({
  label, name, value, onChange, onActive,
}: {
  label: string; name: string; value: Signature | null;
  onChange: (s: Signature | null) => void;
  onActive?: (active: boolean) => void; // kunci scroll saat menggambar
}) {
  const [w, setW] = useState(0);
  const [live, setLive] = useState('');
  const buf = useRef('');
  const wRef = useRef(0);
  wRef.current = w;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        onActive?.(true);
        const { locationX: x, locationY: y } = e.nativeEvent;
        buf.current += `M${x.toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`;
        setLive(buf.current);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        buf.current += `L${x.toFixed(1)} ${y.toFixed(1)}`;
        setLive(buf.current);
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    }),
  ).current;

  function finish() {
    onActive?.(false);
    if (buf.current) onChange({ d: (value?.d ?? '') + buf.current, w: wRef.current, h: HEIGHT });
    buf.current = '';
    setLive('');
  }

  const shown = (value?.d ?? '') + live;
  const vb = value && value.w ? `0 0 ${value.w} ${value.h}` : `0 0 ${w || 1} ${HEIGHT}`;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt size={12} weight="semi" color={C.sub}>{label}</Txt>
        <Pressable
          onPress={() => { buf.current = ''; setLive(''); onChange(null); }}
          hitSlop={8}
          style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
          <Icon name="eraser" size={15} color={C.mute} />
          <Txt size={11} color={C.mute}>Hapus</Txt>
        </Pressable>
      </View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={{
          height: HEIGHT, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)',
          borderWidth: 1, borderColor: value ? C.lime : C.border, overflow: 'hidden',
        }}>
        <Svg width="100%" height={HEIGHT} viewBox={vb} pointerEvents="none">
          {shown ? (
            <Path d={shown} stroke="#0B1A12" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : null}
        </Svg>
        {!shown && (
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={12} color="#8A968F">Tanda tangan di sini</Txt>
          </View>
        )}
        <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 26, height: 1, backgroundColor: '#C5CEC8' }} />
      </View>
      <Txt size={12} weight="med" style={{ textAlign: 'center' }}>{name || '—'}</Txt>
    </View>
  );
}
