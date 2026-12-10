import { useCallback, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, useColorScheme, Alert, ActivityIndicator } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { students } from '../data/student';

const REQUESTS_KEY = '@digital_campus_friend_requests'; // Existing outgoing requests — do not rename.
const INCOMING_KEY = '@digital_campus_incoming_friend_requests';
const FRIENDS_KEY = '@digital_campus_accepted_friends';
type Student = (typeof students)[number];
type Tab = 'friends' | 'incoming' | 'sent';
type Lists = { sent: string[]; incoming: string[]; friends: string[] };
const empty: Lists = { sent: [], incoming: [], friends: [] };
const normalize = (raw: string | null): string[] => {
  try {
    const data: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? [...new Set(data.filter((x): x is string => typeof x === 'string'))] : [];
  } catch { return []; }
};

export default function FriendsScreen() {
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FC';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#C8D3E5' : '#686184';
  const [tab, setTab] = useState<Tab>('friends');
  const [lists, setLists] = useState<Lists>(empty);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const readLists = useCallback(async (): Promise<Lists> => {
    const [sent, incoming, friends] = await AsyncStorage.multiGet([REQUESTS_KEY, INCOMING_KEY, FRIENDS_KEY]);
    return { sent: normalize(sent[1]), incoming: normalize(incoming[1]), friends: normalize(friends[1]) };
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    void readLists().then(data => { if (active) setLists(data); })
      .catch(() => { if (active) Alert.alert('Помилка', 'Не вдалося завантажити список друзів.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [readLists]));

  const update = async (change: (current: Lists) => Lists) => {
    if (busy) return;
    setBusy(true);
    try {
      const current = await readLists();
      const next = change(current);
      await AsyncStorage.multiSet([
        [REQUESTS_KEY, JSON.stringify(next.sent)],
        [INCOMING_KEY, JSON.stringify(next.incoming)],
        [FRIENDS_KEY, JSON.stringify(next.friends)],
      ]);
      setLists(next);
    } catch {
      Alert.alert('Помилка', 'Не вдалося зберегти зміни. Спробуй ще раз.');
    } finally { setBusy(false); }
  };

  const cancel = (id: string) => void update(c => ({ ...c, sent: c.sent.filter(x => x !== id) }));
  const decline = (id: string) => void update(c => ({ ...c, incoming: c.incoming.filter(x => x !== id) }));
  const accept = (id: string) => void update(c => ({
    sent: c.sent.filter(x => x !== id),
    incoming: c.incoming.filter(x => x !== id),
    friends: [...new Set([...c.friends, id])],
  }));
  const remove = (id: string) => Alert.alert('Видалити з друзів?', 'Цю дію можна буде змінити, надіславши новий запит.', [
    { text: 'Скасувати', style: 'cancel' },
    { text: 'Видалити', style: 'destructive', onPress: () => void update(c => ({ ...c, friends: c.friends.filter(x => x !== id) })) },
  ]);
  const addDemoRequest = () => {
    const available = students.find(s => {
      const id = String(s.id);
      return !lists.incoming.includes(id) && !lists.sent.includes(id) && !lists.friends.includes(id);
    });
    if (!available) { Alert.alert('Немає кандидатів', 'Усі демонстраційні студенти вже є в списках.'); return; }
    void update(c => ({ ...c, incoming: [...c.incoming, String(available.id)] }));
  };

  const currentIds = lists[tab];
  const currentStudents: Student[] = students.filter(s => currentIds.includes(String(s.id)));
  const goStudent = (id: string) => router.push({ pathname: '/student/[id]', params: { id } });
  const goChat = (id: string) => router.push({ pathname: '/chat/[id]', params: { id } });
  const buttons: { key: Tab; label: string; count: number }[] = [
    { key: 'friends', label: 'Мої друзі', count: lists.friends.length },
    { key: 'incoming', label: 'Вхідні', count: lists.incoming.length },
    { key: 'sent', label: 'Надіслані', count: lists.sent.length },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityLabel="Назад">
        <Ionicons name="arrow-back" size={24} color={fg} />
        <Text style={[styles.backLabel, { color: fg }]}>Назад</Text>
      </Pressable>
      <Text style={[styles.title, { color: fg }]}>Мої друзі 💜</Text>
      <Text style={[styles.subtitle, { color: muted }]}>Знайомства, запити та спілкування в Digital Campus.</Text>
      <View style={[styles.demoNotice, { backgroundColor: surface }]}>
        <Ionicons name="information-circle-outline" size={20} color="#8265F5" />
        <Text style={[styles.demoText, { color: muted }]}>Демонстраційний режим: запити зберігаються лише на цьому пристрої. Інші студенти їх не отримують.</Text>
      </View>
      <View style={styles.tabs}>
        {buttons.map(item => (
          <Pressable key={item.key} onPress={() => setTab(item.key)} style={[styles.tab, { backgroundColor: tab === item.key ? '#8265F5' : surface }]}>
            <Text style={[styles.tabText, { color: tab === item.key ? '#FFFFFF' : fg }]}>{item.label} ({item.count})</Text>
          </Pressable>
        ))}
      </View>
      {loading ? <ActivityIndicator color="#8265F5" style={{ marginTop: 35 }} /> : null}
      {!loading && currentStudents.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: surface }]}>
          <Ionicons name={tab === 'friends' ? 'people-outline' : 'mail-outline'} size={42} color="#8265F5" />
          <Text style={[styles.emptyTitle, { color: fg }]}>{tab === 'friends' ? 'Друзів поки немає' : tab === 'incoming' ? 'Немає вхідних запитів' : 'Немає надісланих запитів'}</Text>
          <Text style={[styles.emptyDescription, { color: muted }]}>{tab === 'incoming' ? 'Для тестування можеш додати демонстраційний запит.' : 'Знайди цікавих студентів у пошуку та переглянь їхні профілі.'}</Text>
          {tab !== 'incoming' ? (
            <Pressable onPress={() => router.push('/(tabs)/students')} style={styles.primaryButton}>
              <Text style={styles.primaryText}>Знайти студентів</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!loading && currentStudents.map(student => {
        const id = String(student.id);
        return (
          <View key={id} style={[styles.card, { backgroundColor: surface }]}>
            <Pressable style={styles.studentRow} onPress={() => goStudent(id)}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{student.avatar}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.studentName, { color: fg }]}>{student.name}</Text>
                <Text style={[styles.university, { color: muted }]}>{student.university}</Text>
                <Text style={styles.status}>{tab === 'friends' ? '● У друзях' : tab === 'incoming' ? '● Демонстраційний вхідний запит' : '● Запит надіслано'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={muted} />
            </Pressable>
            <View style={styles.actions}>
              {tab === 'friends' ? (
                <>
                  <Pressable disabled={busy} style={[styles.action, styles.primaryAction]} onPress={() => goChat(id)}><Ionicons name="chatbubble-outline" size={17} color="#FFFFFF" /><Text style={styles.primaryText}>Написати</Text></Pressable>
                  <Pressable disabled={busy} style={[styles.action, styles.secondaryAction]} onPress={() => remove(id)}><Text style={styles.secondaryText}>Видалити</Text></Pressable>
                </>
              ) : tab === 'incoming' ? (
                <>
                  <Pressable disabled={busy} style={[styles.action, styles.primaryAction]} onPress={() => accept(id)}><Text style={styles.primaryText}>Прийняти</Text></Pressable>
                  <Pressable disabled={busy} style={[styles.action, styles.secondaryAction]} onPress={() => decline(id)}><Text style={styles.secondaryText}>Відхилити</Text></Pressable>
                </>
              ) : (
                <Pressable disabled={busy} style={[styles.action, styles.secondaryAction, { flex: 1 }]} onPress={() => cancel(id)}><Text style={styles.secondaryText}>Скасувати запит</Text></Pressable>
              )}
            </View>
          </View>
        );
      })}
      {!loading && tab === 'incoming' ? (
        <Pressable disabled={busy} onPress={addDemoRequest} style={[styles.demoButton, { borderColor: '#8265F5' }]}>
          <Ionicons name="add-circle-outline" size={20} color="#8265F5" />
          <Text style={styles.demoButtonText}>Додати тестовий вхідний запит</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 55, paddingBottom: 50 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 25 },
  backLabel: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 27, fontWeight: '800', marginBottom: 9 },
  subtitle: { fontSize: 14, lineHeight: 21, marginBottom: 16 },
  demoNotice: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 15, alignItems: 'flex-start', marginBottom: 18 },
  demoText: { fontSize: 12, lineHeight: 18, flex: 1 },
  tabs: { flexDirection: 'row', gap: 7, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  card: { borderRadius: 22, padding: 16, marginBottom: 14 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 55, height: 55, borderRadius: 18, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 28 },
  studentName: { fontSize: 16, fontWeight: '800', marginBottom: 5 },
  university: { fontSize: 12, lineHeight: 17 },
  status: { color: '#8265F5', fontSize: 12, fontWeight: '700', marginTop: 7 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 16 },
  action: { flex: 1, borderRadius: 13, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  primaryAction: { backgroundColor: '#8265F5' },
  secondaryAction: { backgroundColor: '#EEE9FF' },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryText: { color: '#654AC6', fontWeight: '700', fontSize: 13 },
  emptyCard: { borderRadius: 22, padding: 25, alignItems: 'center', gap: 14 },
  emptyTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  emptyDescription: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
  primaryButton: { backgroundColor: '#8265F5', borderRadius: 15, paddingVertical: 13, paddingHorizontal: 20, marginTop: 5 },
  demoButton: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 15, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 },
  demoButtonText: { color: '#8265F5', fontSize: 13, fontWeight: '700' },
});
