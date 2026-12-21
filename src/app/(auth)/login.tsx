import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AuthField, AuthShell, ErrorBanner } from '@/components/sky/auth-ui';
import { Btn, Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';
import { authMessage, useAuth } from '@/lib/auth-context';

export default function LoginScreen() {
  const router = useRouter();
  const { login, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Email dan password wajib diisi.');
    setError('');
    setLoading(true);
    try {
      await login(email, password); // setelah berhasil, router otomatis pindah ke aplikasi
    } catch (e) {
      setError(authMessage(e));
      setLoading(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) return setError('Isi email dulu, lalu tekan “Lupa password”.');
    try {
      await resetPassword(email);
      setError('');
      Alert.alert('Email terkirim', `Link reset password dikirim ke ${email.trim()}. Cek inbox / spam.`);
    } catch (e) {
      setError(authMessage(e));
    }
  };

  return (
    <AuthShell title="Masuk" subtitle="Masuk untuk membuka misi dan log penerbanganmu.">
      <View style={{ gap: 14 }}>
        {error ? <ErrorBanner text={error} /> : null}
        <AuthField
          label="Email" icon="email-outline" value={email} onChangeText={setEmail}
          keyboardType="email-address" autoComplete="email" placeholder="nama@email.com" error={!!error && !email.trim()}
        />
        <AuthField
          label="Password" icon="lock-outline" value={password} onChangeText={setPassword}
          secure autoComplete="password" placeholder="Password" onSubmitEditing={submit} returnKeyType="go"
          error={!!error && !password}
        />
        <Pressable onPress={forgot} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
          <Txt size={12} weight="med" color={C.lime}>Lupa password?</Txt>
        </Pressable>
        <Btn label="Masuk" icon="login" loading={loading} onPress={submit} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 }}>
        <Txt size={13} color={C.sub}>Belum punya akun?</Txt>
        <Pressable onPress={() => router.push('/register')} hitSlop={8}>
          <Txt size={13} weight="semi" color={C.lime}>Daftar</Txt>
        </Pressable>
      </View>
    </AuthShell>
  );
}
