import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { friendlyError } from '../../lib/friends';
import { getMyId, loadConversations, messagePreview, subscribeToMessages, type Conversation } from '../../lib/messages';

export default function ChatsScreen() {
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FC';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#C8D3E5' : '#686184';
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [myId, list] = await Promise.all([getMyId(), loadConversations()]);
      setMe(myId);
      setConversations(list);
      setError('');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    // Нове повідомлення, прочитання чи видалення — оновлюємо список.
    const unsubscribe = subscribeToMessages(() => { void load(); });
    return unsubscribe;
  }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor="#8265F5" />}
    >
      <Text style={styles.brand}>DIGITAL CAMPUS</Text>
      <Text style={[styles.title, { color: fg }]}>Повідомлення 💬</Text>
      <Text style={[styles.subtitle, { color: muted }]}>Твої розмови зі студентами</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {conversations.length > 0 ? conversations.map(({ partner, last, unread }) => (
        <Pressable key={partner.id} style={[styles.item, { backgroundColor: surface }]} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: partner.id } })}>
          <View style={styles.avatar}>
            {partner.avatar_url
              ? <Image source={{ uri: partner.avatar_url }} style={styles.avatarImage} />
              : <Text style={styles.avatarText}>{partner.name.charAt(0).toUpperCase()}</Text>}
          </View>
          <View style={styles.itemContent}>
            <View style={styles.itemHeader}>
              <Text numberOfLines={1} style={[styles.name, { color: fg }]}>{partner.name}</Text>
              <Text style={[styles.time, { color: unread > 0 ? '#ED5571' : muted }]}>{new Date(last.created_at).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })}</Text>
            </View>
            <Text numberOfLines={1} style={[styles.preview, { color: unread > 0 ? fg : muted, fontWeight: unread > 0 ? '700' : '400' }]}>
              {last.sender_id === me ? 'Ти: ' : ''}{messagePreview(last)}
            </Text>
          </View>
          {unread > 0
            ? <View style={styles.badge}><Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text></View>
            : <Ionicons name="chevron-forward" size={18} color={muted} />}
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
  error: { color: '#ED5571', fontSize: 13, marginBottom: 15 },
  item: { borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  avatar: { width: 56, height: 56, backgroundColor: '#EEE9FF', borderRadius: 18, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 24, fontWeight: '800', color: '#654AC6' },
  itemContent: { flex: 1 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 5 },
  name: { fontSize: 16, fontWeight: '800', flex: 1 },
  time: { fontSize: 11 },
  preview: { fontSize: 13 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: '#ED5571', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  empty: { padding: 25, borderRadius: 24, alignItems: 'center', marginTop: 24, gap: 13 },
  emptyTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  button: { backgroundColor: '#8265F5', paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});