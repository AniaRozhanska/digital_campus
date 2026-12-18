import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../components/arcade/pixel';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { deleteMyAccount } from '../lib/safety';
import { supabase } from '../lib/supabase';

const CONFIRM_WORD = 'ВИДАЛИТИ';

const WHAT_IS_DELETED = [
  'Профіль: ім’я, заклад, спеціальність, інтереси й аватар',
  'Усі твої повідомлення, фото й голосові в чатах',
  'Друзі та запити в друзі',
  'Монети, рівень, обраний герой і пригоди',
  'Сам акаунт і вхід за цією поштою',
];

// Остаточне видалення акаунта: потрібні пароль і слово-підтвердження.
export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [errors, setErrors] = useState<{ password?: string; word?: string }>({});
  const [busy, setBusy] = useState(false);

  async function run() {
    try {
      const { data } = await supabase.auth.getUser();
      const email = data.user?.email;
      if (!email) throw new Error('Спочатку увійди в акаунт');
      const { error: checkError } = await supabase.auth.signInWithPassword({ email, password });
      if (checkError) { setErrors({ password: 'Пароль неправильний' }); return; }
      await deleteMyAccount();
      Alert.alert('Акаунт видалено', 'Дякуємо, що були з Digital Campus.');
      router.replace('/');
    } catch (e) {
      Alert.alert('Не вдалося видалити акаунт', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    if (busy) return;
    const next: typeof errors = {};
    if (!password) next.password = 'Введи пароль';
    if (word.trim().toUpperCase() !== CONFIRM_WORD) next.word = `Напиши ${CONFIRM_WORD}`;
    setErrors(next);
    if (Object.keys(next).length) return;
    Alert.alert('Видалити назавжди?', 'Відновити акаунт і дані буде неможливо.', [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Видалити', style: 'destructive', onPress: () => { setBusy(true); void run(); } },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="ВИДАЛЕННЯ АКАУНТА" subtitle="Цю дію не можна скасувати" />

        <Panel color={C.red} inner={{ gap: 12 }}>
          <T v="label" color={C.red}>БУДЕ ВИДАЛЕНО НАЗАВЖДИ</T>
          {WHAT_IS_DELETED.map(item => (
            <View key={item} style={styles.row}>
              <PixelIcon name="close" color={C.red} size={12} />
              <T v="small" color={C.text} style={{ flex: 1 }}>{item}</T>
            </View>
          ))}
          <T v="small" style={{ marginTop: 4 }}>
            Скарги, які інші студенти надіслали на твій акаунт, теж видаляться. Повідомлення зникнуть і в чатах твоїх співрозмовників.
          </T>
        </Panel>

        <Panel inner={{ gap: 18, padding: 18 }} style={{ marginTop: 18 }}>
          <PixelInput label="ПАРОЛЬ" placeholder="••••••••" value={password} secureTextEntry autoComplete="current-password"
            onChangeText={t => { setPassword(t); setErrors(p => ({ ...p, password: undefined })); }} error={errors.password} />
          <PixelInput label={`НАПИШИ «${CONFIRM_WORD}»`} placeholder={CONFIRM_WORD} value={word} autoCapitalize="characters" autoCorrect={false}
            onChangeText={t => { setWord(t); setErrors(p => ({ ...p, word: undefined })); }} error={errors.word} />
          <PixelButton title="ВИДАЛИТИ АКАУНТ" icon="trash" variant="danger" loading={busy} onPress={submit} />
        </Panel>

        <PixelButton title="ПОЛІТИКА КОНФІДЕНЦІЙНОСТІ" icon="book" variant="outline" style={{ marginTop: 18 }} onPress={() => router.push('/privacy')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
