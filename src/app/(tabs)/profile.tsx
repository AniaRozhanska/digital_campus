import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { router, useFocusEffect } from 'expo-router';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  useColorScheme,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
const PROFILE_STORAGE_KEY = '@digital_campus_profile';
const ACCOUNT_PROFILE_PREFIX = '@digital_campus_profile_user_';
const FRIEND_REQUESTS_KEY = '@digital_campus_friend_requests';
const interestOptions = [
  '🎵 Музика', '🎬 Кіно', '📚 Книги', '💻 IT', '🎨 Мистецтво',
  '🏃 Спорт', '✈️ Подорожі', '🎮 Ігри', '📸 Фото', '☕ Кава',
];
type ProfileData = {
  name: string;
  university: string;
  specialty: string;
  course: string;
  bio: string;
  interests: string[];
  photoUri?: string;
};
type ProfileFieldProps = {
  label: string;
  value: string;
onChangeText: (text: string) => void;
  placeholder: string;
  multiline?: boolean;
  editing: boolean;
  background: string;
  textColor: string;
  secondary: string;
};
// IMPORTANT: Keep this component OUTSIDE ProfileScreen so text inputs retain focus.
function ProfileField({
  label, value, onChangeText, placeholder, multiline = false,
  editing, background, textColor, secondary,
}: ProfileFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: secondary }]}>{label}</Text>
      {editing ? (
        <TextInput
value={value}
onChangeText={onChangeText}
placeholder={placeholder}
placeholderTextColor="#9693A8"
multiline={multiline}
style={[
            styles.input,
            { backgroundColor: background, color: textColor },
            multiline && styles.multilineInput,
          ]}
        />
      ) : (
        <Text style={[styles.fieldValue, { color: textColor }]}>
          {value.trim() || 'Не вказано'}
        </Text>
      )}
    </View>
  );
}
export default function ProfileScreen() {
  const isDark = useColorScheme() === 'dark';
  const [editing, setEditing] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [accountEmail, setAccountEmail] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sentRequestsCount, setSentRequestsCount] = useState(0);
useFocusEffect(useCallback(() => {
    let active = true;
    const loadCount = async () => {
      try {
        const saved = await AsyncStorage.getItem(FRIEND_REQUESTS_KEY);
        const ids: unknown = saved ? JSON.parse(saved) : [];
        if (active) setSentRequestsCount(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string').length : 0);
      } catch {
        if (active) setSentRequestsCount(0);
      }
    };
    void loadCount();
    return () => { active = false; };
  }, []));
  const [name, setName] = useState('');
  const [university, setUniversity] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [course, setCourse] = useState('');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [selectingPhoto, setSelectingPhoto] = useState(false);
useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Увійди в акаунт, щоб завантажити профіль');
        const { data, error: profileError } = await supabase
          .from('profiles')
          .select('name, university, specialty, course, bio, interests, avatar_url')
          .eq('id', user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!active) return;
        const localRaw = await AsyncStorage.getItem(ACCOUNT_PROFILE_PREFIX + user.id);
        const local: Partial<ProfileData> = localRaw ? JSON.parse(localRaw) : {};
        if (!active) return;
setAccountId(user.id);
setAccountEmail(user.email ?? '');
// Supabase is authoritative for profile fields and the public avatar URL.
setName(data?.name ?? '');
setUniversity(data?.university ?? '');
setSpecialty(data?.specialty ?? '');
setCourse(data?.course ?? '');
setBio(data?.bio ?? '');
setInterests(Array.isArray(data?.interests) ? data.interests : []);
setPhotoUri(data?.avatar_url || (typeof local.photoUri === 'string' ? local.photoUri : null));
      } catch (error) {
        console.error('Помилка завантаження профілю:', error);
        if (active) Alert.alert('Помилка профілю', error instanceof Error ? error.message : 'Не вдалося завантажити профіль із Supabase');
      } finally {
        if (active) setProfileLoaded(true);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, []);
  const profileStorageKey = accountId ? ACCOUNT_PROFILE_PREFIX + accountId : PROFILE_STORAGE_KEY;
  const signOut = () => {
Alert.alert('Вийти з акаунта?', 'Ти зможеш увійти знову через email і пароль.', [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Вийти', style: 'destructive', onPress: () => { void (async () => {
        if (signingOut) return;
setSigningOut(true);
        try {
          const { error } = await supabase.auth.signOut();
          if (error) throw error;
          router.replace('/login');
        } catch (error) {
Alert.alert('Помилка виходу', error instanceof Error ? error.message : 'Спробуй ще раз');
        } finally {
setSigningOut(false);
        }
      })(); } },
    ]);
  };
const background = isDark ? '#101827' : '#F5F7FC';
  const surface = isDark ? '#1D2A40' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#252047';
  const secondary = isDark ? '#C8D3E5' : '#686184';
  const fieldColors = { editing, background, textColor, secondary };
  function toggleInterest(interest: string) {
setInterests(current => current.includes(interest)
      ? current.filter(item => item !== interest)
      : [...current, interest]);
  }
  async function choosePhoto() {
    if (!profileLoaded || !accountId || selectingPhoto) return;
    try {
setSelectingPhoto(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
Alert.alert('Доступ до фото', 'Дозволь доступ до фотографій у налаштуваннях iPhone.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled || !result.assets[0]?.uri) return;
      const asset = result.assets[0];
      // Upload the actual image bytes, not a local file:// URI.
      const extension = asset.mimeType === 'image/png' ? 'png' : asset.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const contentType = extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
      const file = new File(asset.uri);
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Фото завелике. Обери зображення до 5 МБ.');
      }
      const bytes = await file.arrayBuffer();
      const objectPath = `${accountId}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(objectPath, bytes, { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(objectPath);
      const publicUrl = urlData.publicUrl;
      const { data: updated, error: profileError } = await supabase.from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', accountId)
        .select('id')
        .single();
      if (profileError || !updated) {
        await supabase.storage.from('avatars').remove([objectPath]);
        throw profileError ?? new Error('Не вдалося прив’язати фото до профілю.');
      }
      setPhotoUri(publicUrl);
      try {
        const saved = await AsyncStorage.getItem(profileStorageKey);
        const previous = saved ? JSON.parse(saved) : {};
        await AsyncStorage.setItem(profileStorageKey, JSON.stringify({
          ...previous, name, university, specialty, course, bio, interests,
          photoUri: publicUrl,
        }));
      } catch (localError) {
        console.warn('Не вдалося зберегти локальний кеш фото:', localError);
      }
      Alert.alert('Готово! 💜', 'Фото завантажено в Supabase і доступне іншим студентам.');
    } catch (error) {
      console.error('Помилка вибору фото:', error);
Alert.alert('Помилка завантаження фото', error instanceof Error ? error.message : 'Не вдалося завантажити фото');
    } finally {
setSelectingPhoto(false);
    }
  }
  async function saveProfile() {
    if (!name.trim()) {
Alert.alert('Помилка', 'Введи своє ім’я');
      return;
    }
    if (!profileLoaded || !accountId || saving) {
Alert.alert('Зачекай', 'Профіль ще завантажується');
      return;
    }
setSaving(true);
    try {
      const profileData: ProfileData = {
        name: name.trim(),
        university: university.trim(),
        specialty: specialty.trim(),
        course: course.trim(),
        bio: bio.trim(),
        interests,
        photoUri: photoUri ?? undefined,
      };
// Save remotely first: never report success when the cloud write fails.
      const { data: savedRows, error } = await supabase.from('profiles').upsert({
        id: accountId,
        name: profileData.name,
        university: profileData.university,
        specialty: profileData.specialty,
        course: profileData.course,
        bio: profileData.bio,
        interests: profileData.interests,
      }, { onConflict: 'id' }).select('id, name, university, specialty');
      if (error) throw error;
      console.log('SUPABASE SAVED PROFILE:', JSON.stringify(savedRows));
      if (!savedRows || savedRows.length !== 1 || savedRows[0].id !== accountId) {
        throw new Error('Supabase не підтвердив збереження профілю. Перевір RLS і ID акаунта.');
      }
// Keep an account-scoped offline cache of the profile.
      try {
        await AsyncStorage.setItem(profileStorageKey, JSON.stringify(profileData));
      } catch (localError) {
        console.warn('Не вдалося оновити локальну копію профілю:', localError);
      }
setEditing(false);
Alert.alert('Готово! 💜', 'Профіль збережено в Supabase');
    } catch (error) {
      console.error('Помилка збереження профілю:', error);
Alert.alert('Помилка збереження', error instanceof Error ? error.message : 'Не вдалося зберегти профіль у Supabase');
    } finally {
setSaving(false);
    }
  }
  return (
    <ScrollView
style={{ flex: 1, backgroundColor: background }}
contentContainerStyle={styles.container}
keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: textColor }]}>Мій профіль</Text>
        <Pressable onPress={() => setEditing(current => !current)}>
          <Ionicons name={editing ? 'close-outline' : 'create-outline'} size={25} color="#8265F5" />
        </Pressable>
      </View>
      <View style={[styles.profileCard, { backgroundColor: surface }]}>
        <Pressable style={styles.avatar} onPress={choosePhoto} disabled={selectingPhoto} accessibilityLabel="Вибрати фото профілю">
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatarImage} />
          ) : (
            <Ionicons name="person" size={46} color="#7659ED" />
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={17} color="#FFFFFF" />
          </View>
        </Pressable>
        <Text style={[styles.photoHint, { color: secondary }]}>Натисни, щоб змінити фото</Text>
        <Text style={[styles.name, { color: textColor }]}>{name || 'Студент'}</Text>
        <Text style={[styles.profileSubtitle, { color: secondary }]}>
          {university || 'Додай свій університет'}
        </Text>
      </View>
      <Pressable style={[styles.friendsEntry, { backgroundColor: surface }]} onPress={() => router.push('/friends')} accessibilityRole="button">
        <View style={styles.friendsIcon}><Ionicons name="people-outline" size={24} color="#8265F5" /></View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.friendsTitle, { color: textColor }]}>Мої друзі</Text>
          <Text style={[styles.friendsSubtitle, { color: secondary }]}>Надіслані запити: {sentRequestsCount}</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color={secondary} />
      </Pressable>
      <View style={[styles.detailsCard, { backgroundColor: surface }]}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Особиста інформація</Text>
        <ProfileField label="Ім’я" value={name} onChangeText={setName}
placeholder="Твоє ім’я" {...fieldColors} />
        <ProfileField label="Університет" value={university} onChangeText={setUniversity}
placeholder="Наприклад, Львівська політехніка" {...fieldColors} />
        <ProfileField label="Спеціальність" value={specialty} onChangeText={setSpecialty}
placeholder="Наприклад, Комп’ютерні науки" {...fieldColors} />
        <ProfileField label="Курс" value={course} onChangeText={setCourse}
placeholder="Наприклад, 3" {...fieldColors} />
        <ProfileField label="Про себе" value={bio} onChangeText={setBio}
placeholder="Розкажи трохи про себе" multiline {...fieldColors} />
      </View>
      <View style={[styles.detailsCard, { backgroundColor: surface }]}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Мої інтереси</Text>
        <Text style={[styles.hint, { color: secondary }]}>
          {editing ? 'Обери те, що тобі подобається' : 'Твої інтереси допоможуть знайти друзів'}
        </Text>
        <View style={styles.interests}>
          {(editing ? interestOptions : interests).map(interest => {
            const selected = interests.includes(interest);
            return (
              <Pressable key={interest} disabled={!editing}
onPress={() => toggleInterest(interest)}
style={[styles.interest, { backgroundColor: selected ? '#8265F5' : background }]}>
                <Text style={{ color: selected ? '#FFFFFF' : textColor, fontSize: 13, fontWeight: '600' }}>
                  {interest}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {!editing && interests.length === 0 && (
          <Text style={{ color: secondary }}>Інтереси ще не вибрані</Text>
        )}
      </View>
      {editing && (
        <Pressable style={[styles.saveButton, saving && { opacity: 0.6 }]} disabled={saving} onPress={saveProfile}>
          <Ionicons name="checkmark" size={21} color="#FFFFFF" />
          <Text style={styles.saveText}>{saving ? 'Збереження...' : 'Зберегти профіль'}</Text>
        </Pressable>
      )}
      <View style={[styles.detailsCard, { backgroundColor: surface }]}> 
        <Text style={[styles.sectionTitle, { color: textColor }]}>Акаунт</Text>
        <Text style={{ color: secondary, marginBottom: 14 }}>{accountEmail || 'Email не завантажено'}</Text>
        <Pressable onPress={signOut} disabled={signingOut} style={styles.logoutButton} accessibilityRole="button">
          <Ionicons name="log-out-outline" size={21} color="#D94F67" />
          <Text style={styles.logoutText}>{signingOut ? 'Вихід...' : 'Вийти з акаунта'}</Text>
        </Pressable>
        <Text style={{ color: secondary, fontSize: 12, lineHeight: 18, marginTop: 12 }}>
          Текстові дані профілю синхронізуються із Supabase. Фото профілю зберігається в Supabase Storage і доступне іншим студентам. Друзі та чати ще локальні.
        </Text>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 55, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 27, fontWeight: '800' },
  profileCard: { borderRadius: 24, padding: 25, alignItems: 'center', marginBottom: 18 },
  avatar: { width: 95, height: 95, borderRadius: 48, backgroundColor: '#E7E0FF', justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  avatarImage: { width: 95, height: 95, borderRadius: 48 },
  cameraBadge: { position: 'absolute', right: -3, bottom: -3, width: 30, height: 30, borderRadius: 15, backgroundColor: '#8265F5', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  photoHint: { fontSize: 12, marginBottom: 13 },
  name: { fontSize: 24, fontWeight: '800', marginBottom: 6 },
  profileSubtitle: { fontSize: 14, textAlign: 'center' },
  detailsCard: { borderRadius: 22, padding: 20, marginBottom: 18 },
  sectionTitle: { fontSize: 19, fontWeight: '800', marginBottom: 16 },
  field: { marginBottom: 17 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  fieldValue: { fontSize: 15, fontWeight: '600' },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  multilineInput: { minHeight: 90, textAlignVertical: 'top' },
  hint: { fontSize: 13, marginBottom: 15 },
  interests: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  interest: { borderRadius: 20, paddingHorizontal: 13, paddingVertical: 10 },
  friendsEntry: { borderRadius: 22, padding: 17, marginBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 13 },
  friendsIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center' },
  friendsTitle: { fontSize: 17, fontWeight: '800', marginBottom: 5 },
  friendsSubtitle: { fontSize: 12 },
  saveButton: { backgroundColor: '#8265F5', borderRadius: 18, padding: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  logoutButton: { borderRadius: 16, borderWidth: 1, borderColor: '#D94F67', padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  logoutText: { color: '#D94F67', fontSize: 15, fontWeight: '700' },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
