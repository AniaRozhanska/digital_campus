import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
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
      } catch (error) {
        if (active) { setLoadError(error instanceof Error ? error.message : 'Помилка завантаження'); setStudent(null); }
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [id]));

  const explainDemo = () => Alert.alert('Незабаром', 'Реальні запити в друзі та повідомлення між акаунтами ще не підключені до Supabase. Ми додамо їх наступним етапом.');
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
      <Pressable onPress={explainDemo} style={styles.friendButton}><Ionicons name="person-add-outline" size={21} color="#FFFFFF"/><Text style={styles.friendText}>Додати в друзі</Text></Pressable>
      <Pressable onPress={explainDemo} style={styles.messageButton}><Ionicons name="chatbubble-outline" size={21} color="#FFFFFF"/><Text style={styles.messageText}>Написати студенту</Text></Pressable>
      <Text style={[styles.demoNote, { color: secondary }]}>Профіль завантажено із Supabase. Запити в друзі та повідомлення між акаунтами підключимо окремо.</Text>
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
  demoNote: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 15 },
});
