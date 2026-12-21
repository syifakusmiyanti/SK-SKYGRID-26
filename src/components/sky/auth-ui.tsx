import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark, Wordmark } from '@/components/sky/Logo';
import { Icon, Txt, type IconName } from '@/components/sky/ui';
import { C, F } from '@/constants/sky';

/** Kerangka halaman login / daftar */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#10301F', '#0A1710', C.bg]} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 36, paddingBottom: insets.bottom + 28, paddingHorizontal: 22, gap: 26 }}>
          <View style={{ alignItems: 'center', gap: 14 }}>
            <LogoMark size={64} />
            <Wordmark size={26} tagline />
          </View>
          <View style={{ gap: 4 }}>
            <Txt weight="bold" size={24}>{title}</Txt>
            <Txt size={13} color={C.sub}>{subtitle}</Txt>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function AuthField({
  label, icon, error, secure, ...rest
}: TextInputProps & { label: string; icon: IconName; error?: boolean; secure?: boolean }) {
  const [hidden, setHidden] = useState(!!secure);
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt size={12} weight="med" color={C.sub}>{label}</Txt>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 14, borderRadius: 16,
          backgroundColor: 'rgba(255,255,255,0.045)', borderWidth: 1,
          borderColor: error ? C.red : focus ? C.lime : C.border,
        }}>
        <Icon name={icon} size={19} color={focus ? C.lime : C.mute} />
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
          placeholderTextColor={C.mute}
          autoCapitalize={rest.autoCapitalize ?? 'none'}
          style={{ flex: 1, color: C.text, fontFamily: F.med, fontSize: 15, padding: 0 }}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={C.mute} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function ErrorBanner({ text }: { text: string }) {
  return (
    <View
      style={{
        flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 14,
        backgroundColor: C.red + '1F', borderWidth: 1, borderColor: C.red + '55',
      }}>
      <Icon name="alert-circle-outline" size={18} color={C.red} />
      <Txt size={12} color={C.red} style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}
