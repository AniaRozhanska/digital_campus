import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import {
  deleteRequest, friendlyError,
  loadFriendLists, respondToRequest,
  type FriendEntry, type FriendLists,
} from '../lib/friends';

type Tab = 'friends' | 'incoming' | 'sent';
const empty: FriendLists = { friends: [], incoming: [], sent: [] };

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';

export default function FriendsScreen() {
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FC';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#C8D3E5' : '#686184';
  const [tab, setTab] = useState<Tab>('friends');
  const [lists, setLists] = useState<FriendLists>(empty);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');

  const reload = useCallback(async () => {
    try {
      setLoadError('');
      setLists(await loadFriendLists());
    } catch (error) {
      setLoadError(friendlyError(error));
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    void reload().finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]));

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const run = async (requestId: string, action: () => Promise<void>) => {
    if (busyId) return;
    setBusyId(requestId);
    try {
      await action();
      await reload();
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  const accept = (e: FriendEntry) => run(e.request.id, () => respondToRequest(e.request.id, 'accepted'));
  const decline = (e: FriendEntry) => run(e.request.id, () => respondToRequest(e.request.id, 'rejected'));
  const cancel = (e: FriendEntry) => run(e.request.id, () => deleteRequest(e.request.id));
  const remove = (e: FriendEntry) => Alert.alert(
    'Видалити з друзів?',
    `${e.profile.name} зникне з твого списку друзів. Потім можна буде надіслати новий запит.`,
    [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Видалити', style: 'destructive', onPress: () => void run(e.request.id, () => deleteRequest(e.request.id)) },
    ],
  );

  const goStudent = (id: string) => router.push({ pathname: '/student/[id]', params: { id } });
  const chatSoon = () => Alert.alert('Незабаром', 'Чат між акаунтами підключимо наступним етапом.');

  const current = lists[tab];
  const buttons: { key: Tab; label: string; count: number }[] = [
    { key: 'friends', label: 'Мої друзі', count: lists.friends.length },
    { key: 'incoming', label: 'Вхідні', count: lists.incoming.length },
    { key: 'sent', label: 'Надіслані', count: lists.sent.length },
  ];
  const statusText: Record<Tab, string> = {
    friends: '● У друзях',
    incoming: '● Хоче додати тебе в друзі',
    sent: '● Запит надіслано',
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#8265F5" />}
    >
      <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityLabel="Назад">
        <Ionicons name="arrow-back" size={24} color={fg} />
        <Text style={[styles.backLabel, { color: fg }]}>Назад</Text>
      </Pressable>
      <Text style={[styles.title, { color: fg }]}>Мої друзі 💜</Text>
      <Text style={[styles.subtitle, { color: muted }]}>Знайомства та запити в Digital Campus. Потягни вниз, щоб оновити.</Text>

      <View style={styles.tabs}>
        {buttons.map(item => (
          <Pressable key={item.key} onPress={() => setTab(item.key)}
            style={[styles.tab, { backgroundColor: tab === item.key ? '#8265F5' : surface }]}>
            <Text style={[styles.tabText, { color: tab === item.key ? '#FFFFFF' : fg }]}>{item.label} ({item.count})</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <ActivityIndicator color="#8265F5" style={{ marginTop: 35 }} /> : null}

      {!loading && loadError ? (
        <View style={[styles.emptyCard, { backgroundColor: surface }]}>
          <Ionicons name="cloud-offline-outline" size={42} color="#ED5571" />
          <Text style={[styles.emptyTitle, { color: fg }]}>Не вдалося завантажити</Text>
          <Text style={[styles.emptyDescription, { color: muted }]}>{loadError}</Text>
          <Pressable onPress={onRefresh} style={styles.primaryButton}><Text style={styles.primaryText}>Спробувати ще раз</Text></Pressable>
        </View>
      ) : null}

      {!loading && !loadError && current.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: surface }]}>
          <Ionicons name={tab === 'friends' ? 'people-outline' : 'mail-outline'} size={42} color="#8265F5" />
          <Text style={[styles.emptyTitle, { color: fg }]}>
            {tab === 'friends' ? 'Друзів поки немає' : tab === 'incoming' ? 'Немає вхідних запитів' : 'Немає надісланих запитів'}
          </Text>
          <Text style={[styles.emptyDescription, { color: muted }]}>Знайди цікавих студентів у пошуку та додай їх у друзі з профілю.</Text>
          <Pressable onPress={() => router.push('/(tabs)/students')} style={styles.primaryButton}>
            <Text style={styles.primaryText}>Знайти студентів</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !loadError && current.map(entry => {
        const { profile } = entry;
        const busy = busyId === entry.request.id;
        const details = [profile.specialty, profile.course ? `${profile.course} курс` : ''].filter(Boolean).join(' · ');
        return (
          <View key={entry.request.id} style={[styles.card, { backgroundColor: surface, opacity: busy ? 0.6 : 1 }]}>
            <Pressable style={styles.studentRow} onPress={() => goStudent(profile.id)}>
              <View style={styles.avatar}>
                {profile.avatar_url
                  ? <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
                  : <Text style={styles.avatarText}>{initials(profile.name)}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.studentName, { color: fg }]}>{profile.name}</Text>
                {!!profile.university && <Text style={[styles.university, { color: muted }]}>{profile.university}</Text>}
                {!!details && <Text style={[styles.university, { color: muted }]}>{details}</Text>}
                <Text style={styles.status}>{statusText[tab]}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={muted} />
            </Pressable>
            <View style={styles.actions}>
              {tab === 'friends' ? (
                <>
                  <Pressable disabled={!!busyId} style={[styles.action, styles.primaryAction]} onPress={chatSoon}>
                    <Ionicons name="chatbubble-outline" size={17} color="#FFFFFF" /><Text style={styles.primaryText}>Написати</Text>
                  </Pressable>
                  <Pressable disabled={!!busyId} style={[styles.action, styles.secondaryAction]} onPress={() => remove(entry)}>
                    <Text style={styles.secondaryText}>Видалити</Text>
                  </Pressable>
                </>
              ) : tab === 'incoming' ? (
                <>
                  <Pressable disabled={!!busyId} style={[styles.action, styles.primaryAction]} onPress={() => void accept(entry)}>
                    <Text style={styles.primaryText}>Прийняти</Text>
                  </Pressable>
                  <Pressable disabled={!!busyId} style={[styles.action, styles.secondaryAction]} onPress={() => void decline(entry)}>
                    <Text style={styles.secondaryText}>Відхилити</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable disabled={!!busyId} style={[styles.action, styles.secondaryAction, { flex: 1 }]} onPress={() => void cancel(entry)}>
                  <Text style={styles.secondaryText}>Скасувати запит</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 55, paddingBottom: 50 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 25 },
  backLabel: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 27, fontWeight: '800', marginBottom: 9 },
  subtitle: { fontSize: 14, lineHeight: 21, marginBottom: 18 },
  tabs: { flexDirection: 'row', gap: 7, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  card: { borderRadius: 22, padding: 16, marginBottom: 14 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 55, height: 55, borderRadius: 18, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: 55, height: 55 },
  avatarText: { fontSize: 18, fontWeight: '800', color: '#654AC6' },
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
});