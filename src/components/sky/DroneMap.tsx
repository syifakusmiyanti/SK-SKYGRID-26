import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';

import { MAP_HTML } from '@/components/sky/map-html';
import type { DroneMapProps, MapCmd, MapEvent, MapHandle } from '@/components/sky/map-types';

// tipe bawaan react-native-webview belum mengenali `ref` di versi RN ini
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WebView = RNWebView as any;

/** Native (Android/iOS): Leaflet di dalam WebView */
const DroneMap = forwardRef<MapHandle, DroneMapProps>(function DroneMap({ onEvent }, ref) {
  const wv = useRef<{ injectJavaScript: (js: string) => void }>(null);
  const ready = useRef(false);
  const queue = useRef<MapCmd[]>([]);

  const run = (c: MapCmd) => wv.current?.injectJavaScript(`window.__cmd(${JSON.stringify(c)});true;`);

  useImperativeHandle(ref, () => ({
    send(c) {
      if (ready.current) run(c);
      else queue.current.push(c);
    },
  }), []);

  const onMessage = (e: WebViewMessageEvent) => {
    let m: MapEvent;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'ready') {
      ready.current = true;
      queue.current.splice(0).forEach(run);
    }
    onEvent?.(m);
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <WebView
        ref={wv}
        originWhitelist={['*']}
        source={{ html: MAP_HTML, baseUrl: 'https://localhost' }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: '#060B08' }}
        containerStyle={{ backgroundColor: '#060B08' }}
      />
    </View>
  );
});

export default DroneMap;
