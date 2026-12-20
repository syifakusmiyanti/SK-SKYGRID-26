import { Tabs } from 'expo-router/js-tabs';

import TabBar from '@/components/sky/TabBar';
import { C } from '@/constants/sky';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="preflight" />
      <Tabs.Screen name="postflight" />
      <Tabs.Screen name="logs" />
    </Tabs>
  );
}
