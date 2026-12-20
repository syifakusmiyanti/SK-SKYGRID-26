import { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, Pressable, UIManager, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Txt, type IconName } from '@/components/sky/ui';
import { C } from '@/constants/sky';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'view-dashboard-outline' },
  plan: { label: 'Plan', icon: 'map-marker-path' },
  preflight: { label: 'Pre-Flight', icon: 'airplane-takeoff' },
  postflight: { label: 'Post-Flight', icon: 'airplane-landing' },
  logs: { label: 'Logs', icon: 'history' },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function TabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const [kb, setKb] = useState(false);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  useEffect(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }, [state.index]);

  if (kb) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 14, right: 14, bottom: Math.max(insets.bottom, 10) + 6 }}>
      <View
        style={{
          flexDirection: 'row', backgroundColor: 'rgba(12,22,16,0.96)', borderRadius: 30,
          padding: 7, gap: 4, borderWidth: 1, borderColor: C.border,
          shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 14,
        }}>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {state.routes.map((route: any, index: number) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const onPress = () => {
            const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={{
                flex: focused ? 2.3 : 1, height: 50, borderRadius: 24, flexDirection: 'row',
                alignItems: 'center', justifyContent: 'center', gap: 6,
                backgroundColor: focused ? C.lime : 'transparent',
              }}>
              <Icon name={meta.icon} size={22} color={focused ? '#0A1408' : C.sub} />
              {focused ? <Txt size={12} weight="semi" color="#0A1408" numberOfLines={1}>{meta.label}</Txt> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
