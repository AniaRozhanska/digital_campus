import { useCallback, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, useColorScheme } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { students } from '../../data/student';

type Message = { id: string; text: string; createdAt: number; sender: 'me' | 'them' };
const chatKey = (id: number) => `@digital_campus_chat_${id}`;

export default function ChatsScreen() {
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FC';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#C8D3E5' : '#686184';
  const [conversations, setConversations] = useState<{ student: (typeof students)[number]; last: Message; count: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function load() {
      try {
        const entries = await Promise.all(students.map(async student => {
          const raw = await AsyncStorage.getItem(chatKey(student.id));
          const messages: Message[] = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(messages) || messages.length === 0) return null;
          return { student, last: messages[messages.length - 1], count: messages.length };
        }));
        if (active) setConversations(entries.filter((x): x is NonNullable<typeof x> => x !== null).sort((a, b) => b.last.createdAt - a.last.createdAt));
      } catch (error) {
        console.warn('Не вдалося завантажити чати:', error);
        if (active) setConversations([]);
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, []));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={styles.page}>
      <Text style={styles.brand}>DIGITAL CAMPUS</Text>
      <Text style={[styles.title, { color: fg }]}>Повідомлення 💬</Text>
      <Text style={[styles.subtitle, { color: muted }]}>Твої розмови зі студентами</Text>
      {conversations.length > 0 ? conversations.map(({ student, last }) => (
        <Pressable key={student.id} style={[styles.item, { backgroundColor: surface }]} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: String(student.id) } })}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{student.avatar}</Text></View>
          <View style={styles.itemContent}>
            <View style={styles.itemHeader}>
              <Text numberOfLines={1} style={[styles.name, { color: fg }]}>{student.name}</Text>
              <Text style={[styles.time, { color: muted }]}>{new Date(last.createdAt).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })}</Text>
            </View>
            <Text numberOfLines={1} style={[styles.preview, { color: muted }]}>{last.sender === 'me' ? 'Ти: ' : ''}{last.text}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={muted} />
        </Pressable>
      )) : (
        <View style={[styles.empty, { backgroundColor: surface }]}>
          <Ionicons name="chatbubbles-outline" size={52} color="#8265F5" />
          <Text style={[styles.emptyTitle, { color: fg }]}>{loading ? 'Завантаження...' : 'Поки немає розмов'}</Text>
          <Text style={[styles.emptyText, { color: muted }]}>Відкрий анкету студента й натисни «Написати студенту», щоб розпочати чат.</Text>
          <Pressable style={styles.button} onPress={() => router.push('/(tabs)/students')}>
            <Ionicons name="people-outline" size={19} color="#FFFFFF" />
            <Text style={styles.buttonText}>Знайти студентів</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 55, paddingHorizontal: 22, paddingBottom: 40 },
  brand: { color: '#8265F5', fontWeight: '800', letterSpacing: 2, fontSize: 12, marginBottom: 10 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 7 },
  subtitle: { fontSize: 14, marginBottom: 25 },
  item: { borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  avatar: { width: 56, height: 56, backgroundColor: '#EEE9FF', borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 29 },
  itemContent: { flex: 1 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 5 },
  name: { fontSize: 16, fontWeight: '800', flex: 1 },
  time: { fontSize: 11 },
  preview: { fontSize: 13 },
  empty: { padding: 25, borderRadius: 24, alignItems: 'center', marginTop: 24, gap: 13 },
  emptyTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  button: { backgroundColor: '#8265F5', paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
