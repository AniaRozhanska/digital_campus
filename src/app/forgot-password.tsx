import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../components/arcade/pixel';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { supabase } from '../lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

// Дістаємо токен із посилання листа (навіть якщо пошта «загорнула» його у своє посилання).
function tokenFromLink(text: string) {
  let s = text.trim();
  for (let i = 0; i < 3; i++) { try { s = decodeURIComponent(s); } catch { break; } }
  const m = s.match(/[?&#]token(?:_hash)?=([A-Za-z0-9_-]{10,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : null;
}

// Скидання пароля посиланням з листа. В Expo Go посилання не відкриває застосунок,
// тому його можна скопіювати й вставити сюди — ми самі перевіримо токен у Supabase.
export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const cleanEmail = email.trim().toLowerCase();

  async function send() {
    if (busy || cooldown > 0) return;
    if (!EMAIL_RE.test(cleanEmail)) { setError('Введи правильну електронну адресу'); return; }
    setError('');
    setBusy(true);
    try {
      // Адреса, куди поверне посилання з листа (в Expo Go — exp://…/--/reset-password).
      const redirectTo = Linking.createURL('reset-password');
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
      if (sendError) throw sendError;
      setSent(true);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      const msg = friendlyError(e);
      Alert.alert('Не вдалося надіслати лист', /rate limit|security purposes/i.test(msg)
        ? 'Забагато спроб. Зачекай кілька хвилин і спробуй знову.' : msg);
    } finally {
      setBusy(false);
    }
  }

  async function submitLink() {
    if (busy) return;
    const token = tokenFromLink(link);
    if (!token) { setLinkError('Це не схоже на посилання з листа. Скопіюй його повністю.'); return; }
    setLinkError('');
    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' });
      if (verifyError) { setLinkError('Посилання застаріло або вже використане. Надішли новий лист.'); return; }
      router.replace({ pathname: '/reset-password', params: { via: 'link' } });
    } catch (e) {
      setLinkError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="ЗАБУВ ПАРОЛЬ?" subtitle={sent ? `Лист надіслано на ${cleanEmail}` : 'Надішлемо посилання на твою пошту'} />

        {!sent ? (
          <Panel inner={{ gap: 18, padding: 18 }}>
            <PixelInput
              label="EMAIL"
              placeholder="student@college.ua"
              value={email}
              onChangeText={t => { setEmail(t); setError(''); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              error={error}
            />
            <PixelButton title="НАДІСЛАТИ ЛИСТ" icon="play" loading={busy} onPress={() => void send()} />
          </Panel>
        ) : (
          <Panel color={C.cyan} inner={{ gap: 14, padding: 18 }}>
            {[
              'Відкрий лист від Supabase.',
              'Утримуй посилання «Reset password» і обери «Копіювати посилання». Не відкривай його!',
              'Встав посилання нижче й натисни «Далі».',
            ].map((text, i) => (
              <View key={text} style={styles.step}>
                <View style={styles.stepNum}><T v="label" color={C.black}>{i + 1}</T></View>
                <T v="body" style={{ flex: 1 }}>{text}</T>
              </View>
            ))}
            <View style={styles.hint}>
              <PixelIcon name="star" color={C.yellow} size={14} />
              <T v="small" style={{ flex: 1 }}>Листа немає? Перевір «Спам». Посилання діє обмежений час і лише один раз.</T>
            </View>
            <PixelInput
              label="ПОСИЛАННЯ З ЛИСТА"
              placeholder="https://…supabase.co/auth/v1/verify?token=…"
              value={link}
              onChangeText={t => { setLink(t); setLinkError(''); }}
              autoCapitalize="none"
              autoCorrect={false}
              error={linkError}
            />
            <PixelButton title="ДАЛІ" icon="play" loading={busy} disabled={!link.trim()} onPress={() => void submitLink()} />
          </Panel>
        )}

        {sent && (
          <View style={styles.footer}>
            <Pressable onPress={() => void send()} disabled={cooldown > 0 || busy} hitSlop={10} accessibilityRole="button">
              <T v="label" color={cooldown > 0 ? C.dim : C.pink}>{cooldown > 0 ? `НАДІСЛАТИ ЩЕ РАЗ ЧЕРЕЗ ${cooldown} С` : 'НАДІСЛАТИ ЩЕ РАЗ'}</T>
            </Pressable>
            <Pressable onPress={() => { setSent(false); setCooldown(0); }} hitSlop={10} accessibilityRole="button">
              <T v="label" color={C.cyan}>ІНША ПОШТА</T>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: { width: 30, height: 30, backgroundColor: C.cyan, alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 4 },
  footer: { alignItems: 'center', gap: 16, marginTop: 28 },
});
