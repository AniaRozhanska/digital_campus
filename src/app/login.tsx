import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Rise, Starfield } from '../components/arcade/intro';
import { LadderScene } from '../components/arcade/ladder-scene';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { SocialLogin } from '../components/arcade/social-login';
import { authErrorText } from '../lib/auth-link';
import { supabase } from '../lib/supabase';

type LoginErrors = { email?: string; password?: string };

// 02 ВХІД: email і пароль через Supabase Auth.
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    if (submitting) return;
    const next: LoginErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Введи правильну електронну адресу';
    if (!password) next.password = 'Введи пароль';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) {
        Alert.alert('Не вдалося увійти', authErrorText(error.message));
        return;
      }
      router.replace('/(tabs)');
    } catch {
      Alert.alert('Помилка мережі', 'Не вдалося зв’язатися із сервером.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Starfield count={28} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <Rise distance={-24}><ScreenHeader back title="ВХІД ГРАВЦЯ" subtitle="Продовж гру з того місця, де зупинився" /></Rise>

        <Rise delay={150} distance={60}>
        <Panel inner={{ gap: 18, padding: 18 }}>
          <PixelInput
            label="EMAIL"
            placeholder="student@college.ua"
            value={email}
            onChangeText={t => { setEmail(t); setErrors(p => ({ ...p, email: undefined })); }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={errors.email}
          />
          <PixelInput
            label="ПАРОЛЬ"
            placeholder="••••••••"
            value={password}
            onChangeText={t => { setPassword(t); setErrors(p => ({ ...p, password: undefined })); }}
            secureTextEntry
            autoComplete="password"
            error={errors.password}
          />
          <Pressable onPress={() => router.push('/forgot-password')} hitSlop={10} style={{ alignSelf: 'flex-end', marginTop: -6 }} accessibilityRole="link">
            <T v="small" color={C.cyan}>Забув пароль?</T>
          </Pressable>
          <PixelButton title="УВІЙТИ" icon="play" onPress={() => void handleLogin()} loading={submitting} style={{ marginTop: 6 }} />
          <SocialLogin />
        </Panel>
        </Rise>

        <Rise delay={350} style={styles.footer}>
          <T v="small">Ще немає акаунта?</T>
          <Pressable onPress={() => router.replace('/register')} hitSlop={10} accessibilityRole="link">
            <T v="label" color={C.pink} style={{ fontSize: 13 }}>НОВА ГРА →</T>
          </Pressable>
        </Rise>

        <Rise delay={500}><LadderScene /></Rise>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  footer: { alignItems: 'center', gap: 14, marginTop: 28 },
});
