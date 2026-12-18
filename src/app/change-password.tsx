import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { supabase } from '../lib/supabase';

type Errors = { current?: string; password?: string; confirm?: string };

// Зміна пароля з профілю: спершу перевіряємо поточний пароль, потім ставимо новий.
export default function ChangePasswordScreen() {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    const next: Errors = {};
    if (!current) next.current = 'Введи поточний пароль';
    if (password.length < 8) next.password = 'Мінімум 8 символів';
    else if (password === current) next.password = 'Новий пароль має відрізнятися від поточного';
    if (confirm !== password) next.confirm = 'Паролі не збігаються';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      const email = data.user?.email;
      if (!email) throw new Error('Спочатку увійди в акаунт');
      // Перевірка поточного пароля: повторний вхід тим самим акаунтом.
      const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: current });
      if (checkError) { setErrors({ current: 'Поточний пароль неправильний' }); return; }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      Alert.alert('Готово', 'Пароль змінено.');
      router.back();
    } catch (e) {
      Alert.alert('Не вдалося змінити пароль', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="ЗМІНА ПАРОЛЯ" subtitle="Захисти свій акаунт новим паролем" />
        <Panel inner={{ gap: 18, padding: 18 }}>
          <PixelInput label="ПОТОЧНИЙ ПАРОЛЬ" placeholder="••••••••" value={current} secureTextEntry autoComplete="current-password"
            onChangeText={t => { setCurrent(t); setErrors(p => ({ ...p, current: undefined })); }} error={errors.current} />
          <PixelInput label="НОВИЙ ПАРОЛЬ" placeholder="Мінімум 8 символів" value={password} secureTextEntry autoComplete="new-password" textContentType="newPassword"
            onChangeText={t => { setPassword(t); setErrors(p => ({ ...p, password: undefined })); }} error={errors.password} />
          <PixelInput label="ЩЕ РАЗ НОВИЙ" placeholder="Повтори пароль" value={confirm} secureTextEntry autoComplete="new-password"
            onChangeText={t => { setConfirm(t); setErrors(p => ({ ...p, confirm: undefined })); }} error={errors.confirm} />
          <PixelButton title="ЗБЕРЕГТИ" icon="check" loading={busy} onPress={() => void save()} />
        </Panel>
        <Pressable onPress={() => router.push('/forgot-password')} hitSlop={10} style={{ alignSelf: 'center', marginTop: 26 }} accessibilityRole="link">
          <T v="label" color={C.pink}>НЕ ПАМ’ЯТАЮ ПОТОЧНИЙ</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
});
