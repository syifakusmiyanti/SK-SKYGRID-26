import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/auth-context';

/** Gerbang awal: belum login → /login, sudah login → /home */
export default function Index() {
  const { user, initializing } = useAuth();
  if (initializing) return null;
  return <Redirect href={user ? '/home' : '/login'} />;
}
