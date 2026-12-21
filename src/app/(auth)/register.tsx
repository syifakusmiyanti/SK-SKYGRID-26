import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AuthField, AuthShell, ErrorBanner } from '@/components/sky/auth-ui';
import { Btn, Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';
import { authMessage, useAuth } from '@/lib/auth-context';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) return setError('Nama lengkap wajib diisi.');
    if (!EMAIL_RE.test(email.trim())) return setError('Format email tidak valid.');
    if (password.length < 6) return setError('Password minimal 6 karakter.');
    if (password !== confirm) return setError('Konfirmasi password tidak sama.');
    setError('');
    setLoading(true);
    try {
      await register(name, email, password); // sukses → otomatis masuk ke aplikasi
    } catch (e) {
      setError(authMessage(e));
      setLoading(false);
    }
  };

  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <AuthShell title="Buat akun" subtitle="Data misi & penerbanganmu tersimpan terpisah untuk tiap akun.">
      <View style={{ gap: 14 }}>
        {error ? <ErrorBanner text={error} /> : null}
        <AuthField label="Nama lengkap" icon="account-outline" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" placeholder="Nama pilot" />
        <AuthField label="Email" icon="email-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" placeholder="nama@email.com" />
        <AuthField label="Password" icon="lock-outline" value={password} onChangeText={setPassword} secure autoComplete="new-password" placeholder="Minimal 6 karakter" />
        <AuthField
          label="Ulangi password" icon="lock-check-outline" value={confirm} onChangeText={setConfirm}
          secure autoComplete="new-password" placeholder="Ketik ulang password" error={mismatch}
          onSubmitEditing={submit} returnKeyType="go"
        />
        {mismatch ? <Txt size={11} color={C.red}>Password belum sama.</Txt> : null}
        <Btn label="Daftar" icon="account-plus-outline" loading={loading} onPress={submit} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 }}>
        <Txt size={13} color={C.sub}>Sudah punya akun?</Txt>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))} hitSlop={8}>
          <Txt size={13} weight="semi" color={C.lime}>Masuk</Txt>
        </Pressable>
      </View>
    </AuthShell>
  );
}
