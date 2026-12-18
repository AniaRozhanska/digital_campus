import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../components/arcade/theme';
import { Empty, Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { supabase } from '../lib/supabase';

type Errors = { password?: string; confirm?: string };

// Параметри з посилання Supabase: токени приходять після «#», помилки — у «#» або «?».
function readParams(url: string) {
  const out = new URLSearchParams();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';
  for (const part of [query, hash]) new URLSearchParams(part).forEach((v, k) => out.set(k, v));
  return out;
}

// Сюди веде посилання «Reset password» з листа: створюємо сесію з токенів і просимо новий пароль.
export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const url = Linking.useLinkingURL();
  const { via } = useLocalSearchParams<{ via?: string }>();
  const [status, setStatus] = useState<'checking' | 'ready' | 'failed'>('checking');
  const [failReason, setFailReason] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!url || handled.current === url) return;
    const params = readParams(url);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const error = params.get('error_description') ?? params.get('error');
    if (!accessToken && !refreshToken && !error) return; // ще не те посилання
    handled.current = url;

    void (async () => {
      if (error) {
        setFailReason(/expired|invalid/i.test(error) ? 'Посилання застаріло або вже використане. Надішли новий лист.' : error.replace(/\+/g, ' '));
        setStatus('failed');
        return;
      }
      const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken ?? '', refresh_token: refreshToken ?? '' });
      if (sessionError) {
        setFailReason('Не вдалося відкрити посилання. Надішли новий лист.');
        setStatus('failed');
        return;
      }
      setStatus('ready');
    })();
  }, [url]);

  // Прийшли з «Забув пароль?», де посилання вставили вручну: сесія вже створена.
  useEffect(() => {
    if (via !== 'link') return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) setStatus('ready');
      else { setFailReason('Сесію не знайдено. Надішли новий лист.'); setStatus('failed'); }
    });
    return () => { active = false; };
  }, [via]);

  // Якщо за кілька секунд посилання так і не прийшло — показуємо підказку.
  useEffect(() => {
    if (status !== 'checking') return;
    const t = setTimeout(() => {
      setFailReason('Відкрий посилання «Reset password» з листа на цьому телефоні.');
      setStatus(s => (s === 'checking' ? 'failed' : s));
    }, 6000);
    return () => clearTimeout(t);
  }, [status]);

  async function save() {
    if (busy) return;
    const next: Errors = {};
    if (password.length < 8) next.password = 'Мінімум 8 символів';
    if (confirm !== password) next.confirm = 'Паролі не збігаються';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      Alert.alert('Пароль змінено', 'Тепер ти в грі з новим паролем.');
      router.replace('/(tabs)');
    } catch (e) {
      const msg = friendlyError(e);
      Alert.alert('Не вдалося змінити пароль', /should be different/i.test(msg) ? 'Новий пароль має відрізнятися від старого.' : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="НОВИЙ ПАРОЛЬ" subtitle="Останній крок — і ти знову в грі" />

        {status === 'checking' && (
          <View style={styles.center}><ActivityIndicator color={C.yellow} size="large" /><T v="label">ПЕРЕВІРЯЄМО ПОСИЛАННЯ…</T></View>
        )}

        {status === 'failed' && (
          <Empty icon="close" title="ПОСИЛАННЯ НЕ СПРАЦЮВАЛО" text={failReason}>
            <PixelButton title="НАДІСЛАТИ НОВИЙ ЛИСТ" icon="play" onPress={() => router.replace('/forgot-password')} />
          </Empty>
        )}

        {status === 'ready' && (
          <Panel color={C.cyan} inner={{ gap: 18, padding: 18 }}>
            <PixelInput label="НОВИЙ ПАРОЛЬ" placeholder="Мінімум 8 символів" value={password} secureTextEntry autoComplete="new-password" textContentType="newPassword"
              onChangeText={t => { setPassword(t); setErrors(p => ({ ...p, password: undefined })); }} error={errors.password} />
            <PixelInput label="ЩЕ РАЗ ПАРОЛЬ" placeholder="Повтори пароль" value={confirm} secureTextEntry autoComplete="new-password"
              onChangeText={t => { setConfirm(t); setErrors(p => ({ ...p, confirm: undefined })); }} error={errors.confirm} />
            <PixelButton title="ЗБЕРЕГТИ ПАРОЛЬ" icon="check" loading={busy} onPress={() => void save()} />
          </Panel>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  center: { alignItems: 'center', gap: 16, marginTop: 60 },
});
