import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../components/arcade/theme';
import { DotTrail, Girder, Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { SocialLogin } from '../components/arcade/social-login';
import { authCallbackUrl, authErrorText } from '../lib/auth-link';
import { supabase } from '../lib/supabase';

type FormErrors = { name?: string; email?: string; password?: string; confirmPassword?: string };

// НОВА ГРА: реєстрація через Supabase Auth.
export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next: FormErrors = {};
    if (name.trim().length < 2) next.name = "Введи ім'я (мінімум 2 символи)";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Введи правильну електронну адресу';
    if (password.length < 8) next.password = 'Пароль має містити мінімум 8 символів';
    if (!confirmPassword) next.confirmPassword = 'Підтверди пароль';
    else if (confirmPassword !== password) next.confirmPassword = 'Паролі не збігаються';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleRegister() {
    if (submitting || !validate()) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: authCallbackUrl() },
      });
      if (error) {
        Alert.alert('Помилка реєстрації', authErrorText(error.message));
        return;
      }
      if (data.session) {
        // Новий гравець одразу обирає героя.
        router.replace('/heroes');
      } else {
        Alert.alert(
          'Перевір електронну пошту',
          'Якщо для цієї адреси можлива реєстрація, на неї надійде лист із підтвердженням. Після підтвердження увійди в акаунт.',
          [{ text: 'До входу', onPress: () => router.replace('/login') }],
        );
      }
    } catch (e) {
      Alert.alert('Помилка мережі', authErrorText(e instanceof Error ? e.message : 'network'));
    } finally {
      setSubmitting(false);
    }
  }

  const clear = (key: keyof FormErrors) => setErrors(p => ({ ...p, [key]: undefined }));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="НОВА ГРА" subtitle="Створи гравця, щоб почати пригоду" />

        <Panel color={C.cyan} inner={{ gap: 16, padding: 18 }}>
          <PixelInput label="ІМ'Я ГРАВЦЯ" placeholder="Як тебе звати?" value={name}
            onChangeText={t => { setName(t); clear('name'); }} autoCapitalize="words" autoComplete="name" error={errors.name} />
          <PixelInput label="EMAIL" placeholder="student@college.ua" value={email}
            onChangeText={t => { setEmail(t); clear('email'); }} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={errors.email} />
          <PixelInput label="ПАРОЛЬ" placeholder="Мінімум 8 символів" value={password}
            onChangeText={t => { setPassword(t); clear('password'); }} secureTextEntry autoComplete="new-password" error={errors.password} />
          <PixelInput label="ЩЕ РАЗ ПАРОЛЬ" placeholder="Повтори пароль" value={confirmPassword}
            onChangeText={t => { setConfirmPassword(t); clear('confirmPassword'); }} secureTextEntry autoComplete="new-password" error={errors.confirmPassword} />
          <PixelButton title="СТАРТ" icon="plus" onPress={() => void handleRegister()} loading={submitting} style={{ marginTop: 6 }} />
          <SocialLogin />
          <Pressable onPress={() => router.push('/privacy')} hitSlop={8} accessibilityRole="link" style={{ marginTop: 4 }}>
            <T v="small" style={{ textAlign: 'center', fontSize: 11 }}>
              Реєструючись, ти погоджуєшся з <T v="small" color={C.cyan} style={{ fontSize: 11 }}>політикою конфіденційності</T>
            </T>
          </Pressable>
        </Panel>

        <View style={styles.footer}>
          <T v="small">Уже граєш?</T>
          <Pressable onPress={() => router.replace('/login')} hitSlop={10} accessibilityRole="link">
            <T v="label" color={C.cyan} style={{ fontSize: 13 }}>ПРОДОВЖИТИ →</T>
          </Pressable>
        </View>

        <DotTrail style={{ marginTop: 34 }} />
        <Girder style={{ marginTop: 16, marginHorizontal: -24 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  footer: { alignItems: 'center', gap: 14, marginTop: 28 },
});
