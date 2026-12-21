import { Redirect, Stack } from 'expo-router';

import { C } from '@/constants/sky';
import { useAuth } from '@/lib/auth-context';

export default function AuthLayout() {
  const { user, initializing } = useAuth();
  if (initializing) return null;
  if (user) return <Redirect href="/home" />; // login/daftar berhasil → otomatis ke aplikasi

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'fade' }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
