import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../../components/arcade/pixel';
import { ACCENTS, C, F } from '../../components/arcade/theme';
import { Avatar, Chip, DottedLine, PixelButton, T } from '../../components/arcade/ui';
import { friendlyError, loadFriendLists } from '../../lib/friends';
import { cleanInterest, INTEREST_OPTIONS } from '../../lib/interests';
import { supabase } from '../../lib/supabase';

const SAVED_PLACES_KEY = '@digital_campus_saved_places_v1';
const pad = (n: number) => String(n).padStart(2, '0');

type Form = { name: string; university: string; specialty: string; course: string; bio: string; interests: string[] };
const EMPTY: Form = { name: '', university: '', specialty: '', course: '', bio: '', interests: [] };

// Поле профілю. Винесене за межі екрана, щоб поле вводу не втрачало фокус.
function Field({ label, value, editing, onChange, placeholder, multiline }: {
  label: string; value: string; editing: boolean; onChange: (v: string) => void; placeholder: string; multiline?: boolean;
}) {
  return (
    <View style={{ paddingVertical: 12 }}>
      <T v="tiny" color={C.cyan} style={{ marginBottom: 8 }}>{label}</T>
      {editing ? (
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={C.dim}
          multiline={multiline}
          style={[styles.input, multiline && { minHeight: 90, textAlignVertical: 'top' }]}
        />
      ) : (
        <T v="body" color={value.trim() ? C.text : C.dim}>{value.trim() || 'Не вказано'}</T>
      )}
      {!editing && <DottedLine style={{ marginTop: 12 }} />}
    </View>
  );
}

// 10 МІЙ ПРОФІЛЬ: дані студента, фото, лічильники друзів і місць, редагування.
export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [accountId, setAccountId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [form, setForm] = useState<Form>(EMPTY);
  const [saved, setSaved] = useState<Form>(EMPTY);
  const [photo, setPhoto] = useState<string | null>(null);
  const [counts, setCounts] = useState({ friends: 0, requests: 0, places: 0 });
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) { router.replace('/'); return; }
        const [{ data, error }, lists, placesRaw] = await Promise.all([
          supabase.from('profiles').select('name, university, specialty, course, bio, interests, avatar_url').eq('id', user.id).maybeSingle(),
          loadFriendLists().catch(() => null),
          AsyncStorage.getItem(SAVED_PLACES_KEY).catch(() => null),
        ]);
        if (error) throw error;
        if (!active) return;
        const next: Form = {
          name: data?.name ?? '', university: data?.university ?? '', specialty: data?.specialty ?? '',
          course: data?.course ? String(data.course) : '', bio: data?.bio ?? '',
          interests: Array.isArray(data?.interests) ? data.interests : [],
        };
        let places = 0;
        try { const parsed: unknown = placesRaw ? JSON.parse(placesRaw) : []; places = Array.isArray(parsed) ? parsed.length : 0; } catch { places = 0; }
        setAccountId(user.id);
        setEmail(user.email ?? '');
        setPhoto(data?.avatar_url ?? null);
        setCounts({ friends: lists?.friends.length ?? 0, requests: lists?.incoming.length ?? 0, places });
        setSaved(next);
      } catch (error) {
        if (active) Alert.alert('Помилка профілю', friendlyError(error));
      } finally {
        if (active) setLoaded(true);
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  const set = (key: keyof Form) => (value: string) => setForm(f => ({ ...f, [key]: value }));
  const toggleInterest = (interest: string) => setForm(f => ({
    ...f,
    interests: f.interests.includes(interest) ? f.interests.filter(i => i !== interest) : [...f.interests, interest],
  }));

  async function choosePhoto() {
    if (!accountId || uploading) return;
    try {
      setUploading(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Доступ до фото', 'Дозволь доступ до фотографій у налаштуваннях телефону.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (result.canceled || !result.assets[0]?.uri) return;
      const asset = result.assets[0];
      const ext = asset.mimeType === 'image/png' ? 'png' : asset.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const contentType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      const file = new File(asset.uri);
      if (file.size > 5 * 1024 * 1024) throw new Error('Фото завелике. Обери зображення до 5 МБ.');
      const path = `${accountId}/avatar-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, await file.arrayBuffer(), { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const publicUrl = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { data: updated, error } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', accountId).select('id').single();
      if (error || !updated) {
        await supabase.storage.from('avatars').remove([path]);
        throw error ?? new Error('Не вдалося прив’язати фото до профілю.');
      }
      setPhoto(publicUrl);
    } catch (error) {
      Alert.alert('Помилка завантаження фото', friendlyError(error));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!form.name.trim()) { Alert.alert('Помилка', 'Введи своє ім’я'); return; }
    if (!accountId || saving) return;
    setSaving(true);
    try {
      const clean: Form = {
        name: form.name.trim(), university: form.university.trim(), specialty: form.specialty.trim(),
        course: form.course.trim(), bio: form.bio.trim(), interests: form.interests,
      };
      const { data, error } = await supabase.from('profiles').upsert({ id: accountId, ...clean }, { onConflict: 'id' }).select('id');
      if (error) throw error;
      if (!data || data.length !== 1) throw new Error('Supabase не підтвердив збереження профілю.');
      setSaved(clean);
      setForm(clean);
      setEditing(false);
    } catch (error) {
      Alert.alert('Помилка збереження', friendlyError(error));
    } finally {
      setSaving(false);
    }
  }

  const signOut = () => Alert.alert('Вийти з акаунта?', 'Ти зможеш увійти знову через email і пароль.', [
    { text: 'Скасувати', style: 'cancel' },
    {
      text: 'Вийти', style: 'destructive', onPress: () => void (async () => {
        const { error } = await supabase.auth.signOut();
        if (error) Alert.alert('Помилка виходу', error.message);
        else router.replace('/');
      })(),
    },
  ]);

  if (!loaded) {
    return <View style={styles.center}><ActivityIndicator color={C.yellow} size="large" /></View>;
  }

  const shown = editing ? form : saved;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]} keyboardShouldPersistTaps="handled">
      <T v="title" style={{ marginBottom: 20 }}>ПРОФІЛЬ</T>

      <View style={styles.top}>
        <Pressable onPress={() => void choosePhoto()} disabled={uploading} accessibilityRole="button" accessibilityLabel="Змінити фото профілю">
          <Avatar name={saved.name || 'Гравець'} url={photo} color={C.yellow} size={104} />
          <View style={styles.cameraBadge}>
            {uploading ? <ActivityIndicator color={C.black} size="small" /> : <PixelIcon name="camera" color={C.black} size={18} />}
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="h" numberOfLines={2}>{(saved.name || 'Гравець').toUpperCase()}</T>
          <T v="small" numberOfLines={1}>{email}</T>
        </View>
      </View>

      <View style={styles.counters}>
        {[
          { value: counts.friends, label: 'ДРУЗІ', color: C.cyan, onPress: () => router.push('/friends') },
          { value: counts.requests, label: 'ЗАПИТИ', color: C.pink, onPress: () => router.push({ pathname: '/friends', params: { tab: 'incoming' } }) },
          { value: counts.places, label: 'МІСЦЯ', color: C.orange, onPress: () => router.push('/(tabs)/map') },
        ].map(c => (
          <Pressable key={c.label} onPress={c.onPress} style={[styles.counter, { borderColor: c.color }]} accessibilityRole="button" accessibilityLabel={`${c.label}: ${c.value}`}>
            <Text style={[styles.counterValue, { color: c.color }]}>{pad(c.value)}</Text>
            <T v="tiny">{c.label}</T>
          </Pressable>
        ))}
      </View>

      {editing && <Field label="ІМ'Я" value={form.name} editing onChange={set('name')} placeholder="Твоє ім’я" />}
      <Field label="УНІВЕРСИТЕТ" value={shown.university} editing={editing} onChange={set('university')} placeholder="Наприклад, IT-коледж" />
      <Field label="СПЕЦІАЛЬНІСТЬ" value={shown.specialty} editing={editing} onChange={set('specialty')} placeholder="Наприклад, Інженерія ПЗ" />
      <Field label="КУРС" value={shown.course} editing={editing} onChange={set('course')} placeholder="Наприклад, 3" />
      <Field label="ПРО СЕБЕ" value={shown.bio} editing={editing} onChange={set('bio')} placeholder="Розкажи трохи про себе" multiline />

      <T v="tiny" color={C.cyan} style={{ marginTop: 12, marginBottom: 10 }}>ІНТЕРЕСИ</T>
      <View style={styles.interests}>
        {editing
          ? INTEREST_OPTIONS.map(i => <Chip key={i} label={cleanInterest(i)} active={form.interests.includes(i)} onPress={() => toggleInterest(i)} />)
          : saved.interests.length === 0
            ? <T v="small">Інтереси ще не вибрані</T>
            : saved.interests.map((i, n) => <Chip key={i} label={cleanInterest(i)} active color={ACCENTS[(n + 1) % ACCENTS.length]} />)}
      </View>

      <View style={styles.buttons}>
        {editing ? (
          <>
            <PixelButton small title="ЗБЕРЕГТИ" icon="check" style={{ flex: 1 }} loading={saving} onPress={() => void save()} />
            <PixelButton small title="СКАСУВАТИ" variant="danger" style={{ flex: 1 }} disabled={saving} onPress={() => { setForm(saved); setEditing(false); }} />
          </>
        ) : (
          <>
            <PixelButton small title="РЕДАГУВАТИ" icon="gear" style={{ flex: 1.3 }} onPress={() => { setForm(saved); setEditing(true); }} />
            <PixelButton small title="ВИЙТИ" icon="logout" variant="danger" style={{ flex: 1 }} onPress={signOut} />
          </>
        )}
      </View>

      {!editing && (
        <>
          <PixelButton title="МОЯ QR-КАРТКА" icon="person" variant="cyan" style={{ marginTop: 14 }} onPress={() => router.push('/my-card')} />
          <PixelButton title="ОБЕРИ ГЕРОЯ" icon="star" variant="outline" color={C.pink} style={{ marginTop: 12 }} onPress={() => router.push('/heroes')} />
          <PixelButton title="ЗМІНИТИ ПАРОЛЬ" icon="gear" variant="outline" style={{ marginTop: 12 }} onPress={() => router.push('/change-password')} />

          <T v="label" style={{ marginTop: 30, marginBottom: 4 }}>БЕЗПЕКА Й ДАНІ</T>
          <PixelButton title="ЗАБЛОКОВАНІ" icon="block" variant="outline" style={{ marginTop: 10 }} onPress={() => router.push('/blocked')} />
          <PixelButton title="КОНФІДЕНЦІЙНІСТЬ" icon="shield" variant="outline" style={{ marginTop: 12 }} onPress={() => router.push('/privacy')} />
          <PixelButton title="ВИДАЛИТИ АКАУНТ" icon="trash" variant="outline" color={C.red} style={{ marginTop: 12 }} onPress={() => router.push('/delete-account')} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  page: { paddingHorizontal: 18, paddingBottom: 40 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 20 },
  cameraBadge: { position: 'absolute', right: -10, bottom: -10, width: 38, height: 38, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.bg },
  counters: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  counter: { flex: 1, borderWidth: 3, alignItems: 'center', paddingVertical: 10, gap: 6, minHeight: 60 },
  counterValue: { fontFamily: F.display, fontSize: 16 },
  input: { borderWidth: 3, borderColor: C.blue, backgroundColor: C.panelDeep, color: C.text, fontFamily: F.body, fontSize: 13, paddingHorizontal: 12, paddingVertical: 10 },
  interests: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 28 },
});
