import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import {
  deleteRequest, friendlyError,
  getRelation,
  respondToRequest,
  sendFriendRequest,
  type Relation,
} from '../../lib/friends';
import { supabase } from '../../lib/supabase';

type StudentProfile = {
  id: string; name: string; university: string; specialty: string; course: string;
  bio: string; interests: string[]; avatar_url: string | null;
};

export default function StudentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isDark = useColorScheme() === 'dark';
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [relation, setRelation] = useState<Relation | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const background = isDark ? '#101827' : '#F5F7FC';
  const surface = isDark ? '#1D2A40' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#252047';
  const secondary = isDark ? '#C8D3E5' : '#686184';

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true); setLoadError('');
      try {
        if (!id || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Неправильний ID студента');
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Спочатку увійди в акаунт');
        if (user.id === id) throw new Error('Це твій власний профіль');
        const { data, error } = await supabase.from('profiles')
          .select('id, name, university, specialty, course, bio, interests, avatar_url')
          .eq('id', id).maybeSingle();
        if (error) throw error;
        if (!active) return;
        setStudent(data && data.name?.trim() ? {
          id: data.id, name: data.name, university: data.university ?? '',
          specialty: data.specialty ?? '', course: data.course ?? '', bio: data.bio ?? '',
          interests: Array.isArray(data.interests) ? data.interests : [],
          avatar_url: data.avatar_url ?? null,
        } : null);
        if (data) {
          try {
            const rel = await getRelation(id);
            if (active) setRelation(rel);
          } catch {
            if (active) setRelation(null);
          }
        }
      } catch (error) {
        if (active) { setLoadError(error instanceof Error ? error.message : 'Помилка завантаження'); setStudent(null); }
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [id]));

  const openChat = () => { if (id) router.push({ pathname: '/chat/[id]', params: { id } }); };

  const friendAction = async (action: () => Promise<Relation | void>) => {
    if (!id || friendBusy) return;
    setFriendBusy(true);
    try {
      const result = await action();
      setRelation(result ?? await getRelation(id));
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
      try { setRelation(await getRelation(id)); } catch { /* залишаємо попередній стан */ }
    } finally {
      setFriendBusy(false);
    }
  };

  const onFriendPress = () => {
    if (!id || !relation) return;
    if (relation.state === 'none') {
      void friendAction(() => sendFriendRequest(id));
    } else if (relation.state === 'sent') {
      const request = relation.request;
      Alert.alert('Запит надіслано', 'Скасувати запит у друзі?', [
        { text: 'Ні', style: 'cancel' },
        { text: 'Скасувати запит', style: 'destructive', onPress: () => void friendAction(() => deleteRequest(request.id)) },
      ]);
    } else if (relation.state === 'friends') {
      const request = relation.request;
      Alert.alert('Видалити з друзів?', 'Потім можна буде надіслати новий запит.', [
        { text: 'Скасувати', style: 'cancel' },
        { text: 'Видалити', style: 'destructive', onPress: () => void friendAction(() => deleteRequest(request.id)) },
      ]);
    }
  };

  const friendLabel = !relation ? 'Додати в друзі'
    : relation.state === 'sent' ? 'Запит надіслано'
    : relation.state === 'friends' ? 'У друзях'
    : 'Додати в друзі';
  const friendIcon: keyof typeof Ionicons.glyphMap = !relation ? 'person-add-outline'
    : relation.state === 'sent' ? 'time-outline'
    : relation.state === 'friends' ? 'checkmark-circle-outline'
    : 'person-add-outline';
  if (loading) return <View style={[styles.center, { backgroundColor: background }]}><ActivityIndicator color="#8265F5" size="large"/><Text style={{ color: textColor }}>Завантаження профілю...</Text></View>;
  if (!student) return (
    <View style={[styles.center, { backgroundColor: background }]}>
      <Text style={{ color: textColor, fontSize: 18 }}>{loadError || 'Студента не знайдено'}</Text>
      <Pressable onPress={() => router.back()}><Text style={styles.backText}>Повернутися назад</Text></Pressable>
    </View>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: background }} contentContainerStyle={styles.container}>
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={24} color={textColor} />
        <Text style={[styles.backLabel, { color: textColor }]}>Назад</Text>
      </Pressable>
      <View style={[styles.profileCard, { backgroundColor: surface }]}>
        <View style={styles.avatar}>
          {student.avatar_url
            ? <Image source={{ uri: student.avatar_url }} style={styles.avatarImage} />
            : <Text style={styles.avatarEmoji}>🎓</Text>}
        </View>
        <Text style={[styles.name, { color: textColor }]}>{student.name}</Text>
        <Text style={[styles.university, { color: secondary }]}>{student.university || 'Заклад не вказано'}</Text>
      </View>
      <View style={[styles.card, { backgroundColor: surface }]}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Інформація</Text>
        <View style={styles.infoRow}>
          <Ionicons name="school-outline" size={21} color="#8265F5" />
          <View style={styles.infoContent}>
            <Text style={[styles.infoLabel, { color: secondary }]}>Спеціальність</Text>
            <Text style={[styles.infoValue, { color: textColor }]}>{student.specialty || 'Не вказано'}</Text>
          </View>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={21} color="#8265F5" />
          <View style={styles.infoContent}>
            <Text style={[styles.infoLabel, { color: secondary }]}>Курс</Text>
            <Text style={[styles.infoValue, { color: textColor }]}>{student.course || 'Не вказано'}</Text>
          </View>
        </View>
      </View>
      <View style={[styles.card, { backgroundColor: surface }]}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Інтереси</Text>
        <View style={styles.interests}>
          {student.interests.map(interest => <View key={interest} style={styles.interestChip}><Text style={styles.interestText}>{interest}</Text></View>)}
        </View>
      </View>
      {!!student.bio && <View style={[styles.card, { backgroundColor: surface }]}><Text style={[styles.sectionTitle, { color: textColor }]}>Про себе</Text><Text style={{ color: textColor, lineHeight: 22 }}>{student.bio}</Text></View>}
      {relation?.state === 'incoming' ? (
        <View style={styles.incomingBox}>
          <Text style={[styles.incomingTitle, { color: textColor }]}>{student.name} хоче додати тебе в друзі</Text>
          <View style={styles.incomingActions}>
            <Pressable disabled={friendBusy} onPress={() => { const r = relation.request; void friendAction(() => respondToRequest(r.id, 'accepted')); }} style={[styles.friendButton, styles.halfButton]}>
              <Ionicons name="checkmark-outline" size={21} color="#FFFFFF" /><Text style={styles.friendText}>Прийняти</Text>
            </Pressable>
            <Pressable disabled={friendBusy} onPress={() => { const r = relation.request; void friendAction(() => respondToRequest(r.id, 'rejected')); }} style={[styles.declineButton, styles.halfButton]}>
              <Text style={styles.declineText}>Відхилити</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          disabled={friendBusy || !relation}
          onPress={onFriendPress}
          style={[styles.friendButton, relation && relation.state !== 'none' ? styles.friendButtonDone : null, (friendBusy || !relation) ? { opacity: 0.6 } : null]}
        >
          {friendBusy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name={friendIcon} size={21} color={relation && relation.state !== 'none' ? '#654AC6' : '#FFFFFF'} />}
          <Text style={[styles.friendText, relation && relation.state !== 'none' ? { color: '#654AC6' } : null]}>{friendLabel}</Text>
        </Pressable>
      )}
      <Pressable onPress={openChat} style={styles.messageButton}><Ionicons name="chatbubble-outline" size={21} color="#FFFFFF"/><Text style={styles.messageText}>Написати студенту</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 22, paddingTop: 55, paddingBottom: 45 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 25 },
  backLabel: { fontSize: 16, fontWeight: '600' },
  backText: { color: '#8265F5', fontSize: 16 },
  profileCard: { borderRadius: 24, padding: 30, alignItems: 'center', marginBottom: 18 },
  avatar: { width: 110, height: 110, borderRadius: 55, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center', marginBottom: 17, overflow: 'hidden' },
  avatarImage: { width: 110, height: 110, borderRadius: 55 },
  avatarEmoji: { fontSize: 54 },
  name: { fontSize: 25, fontWeight: '800', marginBottom: 8 },
  university: { fontSize: 14, textAlign: 'center' },
  card: { borderRadius: 22, padding: 22, marginBottom: 18 },
  sectionTitle: { fontSize: 19, fontWeight: '800', marginBottom: 20 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 5 },
  infoValue: { fontSize: 15, fontWeight: '600' },
  interests: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  interestChip: { backgroundColor: '#EEE9FF', paddingHorizontal: 13, paddingVertical: 10, borderRadius: 18 },
  interestText: { color: '#654AC6', fontSize: 13, fontWeight: '600' },
  friendButton: { backgroundColor: '#8265F5', padding: 18, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 12 },
  friendText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  messageButton: { backgroundColor: '#8265F5', padding: 18, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  messageText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  friendButtonDone: { backgroundColor: '#EEE9FF' },
  halfButton: { flex: 1, marginBottom: 0 },
  incomingBox: { marginBottom: 12, gap: 12 },
  incomingTitle: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  incomingActions: { flexDirection: 'row', gap: 10 },
  declineButton: { backgroundColor: '#EEE9FF', padding: 18, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  declineText: { color: '#654AC6', fontSize: 16, fontWeight: '700' },
});