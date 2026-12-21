import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import TabBar from '@/components/sky/TabBar';
import { C } from '@/constants/sky';
import { useAuth } from '@/lib/auth-context';

export default function TabsLayout() {
  const { user, initializing } = useAuth();
  if (initializing) return null;
  if (!user) return <Redirect href="/login" />; // logout → otomatis ke halaman masuk

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="preflight" />
      <Tabs.Screen name="postflight" />
      <Tabs.Screen name="logs" />
    </Tabs>
  );
}
