import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAP_HTML } from '@/components/sky/map-html';
import type { DroneMapProps, MapCmd, MapEvent, MapHandle } from '@/components/sky/map-types';

/** Web (preview di browser): Leaflet di dalam iframe */
const DroneMap = forwardRef<MapHandle, DroneMapProps>(function DroneMap({ onEvent }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const queue = useRef<MapCmd[]>([]);
  const cb = useRef(onEvent);
  useEffect(() => {
    cb.current = onEvent;
  }, [onEvent]);

  const run = (c: MapCmd) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (frame.current?.contentWindow as any)?.__cmd?.(c);
  };

  useImperativeHandle(ref, () => ({
    send(c) {
      if (ready.current) run(c);
      else queue.current.push(c);
    },
  }), []);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      let m: MapEvent;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'ready') {
        ready.current = true;
        queue.current.splice(0).forEach(run);
      }
      cb.current?.(m);
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill}>
      <iframe ref={frame} srcDoc={MAP_HTML} style={{ border: 0, width: '100%', height: '100%' }} title="map" />
    </View>
  );
});

export default DroneMap;
