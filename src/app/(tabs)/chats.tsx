import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../../components/arcade/pixel';
import { accentFor, C, F } from '../../components/arcade/theme';
import { Avatar, DottedLine, Empty, PixelButton, PixelInput, T } from '../../components/arcade/ui';
import { friendlyError } from '../../lib/friends';
import { getMyId, loadConversations, messagePreview, subscribeToMessages, type Conversation } from '../../lib/messages';

// Час для списку: сьогодні — годину, вчора — «Вчора», цього тижня — день, інакше дату.
function shortTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 86_400_000;
  if (date.getTime() >= startOfToday) return date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  if (date.getTime() >= startOfToday - day) return 'Вчора';
  if (date.getTime() >= startOfToday - 6 * day) {
    const s = date.toLocaleDateString('uk-UA', { weekday: 'short' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

// 07 ЧАТИ: список розмов із непрочитаними.
export default function ChatsScreen() {
  const insets = useSafeAreaInsets();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [query, setQuery] = useState('');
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
    return subscribeToMessages(() => { void load(); });
  }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('uk');
    if (!q) return conversations;
    return conversations.filter(c => `${c.partner.name} ${messagePreview(c.last)}`.toLocaleLowerCase('uk').includes(q));
  }, [conversations, query]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={C.yellow} />}
      >
        <T v="title" style={{ marginBottom: 18 }}>ЧАТИ</T>
        <PixelInput icon="search" placeholder="Пошук у чатах" value={query} onChangeText={setQuery} autoCorrect={false} style={{ marginBottom: 12 }} />
        {!!error && <T v="small" color={C.red} style={{ marginBottom: 10 }}>{error}</T>}

        {shown.map(({ partner, last, unread }) => {
          const voice = !last.body && !!last.audio_path;
          return (
            <View key={partner.id}>
              <Pressable
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
                onPress={() => router.push({ pathname: '/chat/[id]', params: { id: partner.id } })}
                accessibilityRole="button"
                accessibilityLabel={`Чат з ${partner.name}${unread ? `, ${unread} непрочитаних` : ''}`}
              >
                <Avatar name={partner.name} url={partner.avatar_url} color={accentFor(partner.id)} size={50} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.itemHead}>
                    <T v="bold" numberOfLines={1} style={{ flex: 1 }}>{partner.name}</T>
                    <Text style={[styles.time, { color: unread ? C.yellow : C.dim }]}>{shortTime(last.created_at)}</Text>
                  </View>
                  <View style={styles.itemHead}>
                    {voice && <PixelIcon name="mic" color={C.cyan} size={12} />}
                    <T v={unread ? 'bold' : 'small'} color={unread ? C.text : C.muted} numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
                      {last.sender_id === me ? 'Ти: ' : ''}{voice ? 'Голосове' : messagePreview(last)}
                    </T>
                    {unread > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text></View>}
                  </View>
                </View>
              </Pressable>
              <DottedLine />
            </View>
          );
        })}

        {!loading && conversations.length === 0 && (
          <Empty icon="chat" title="ПОКИ НЕМАЄ РОЗМОВ" text="Відкрий профіль студента й натисни «Написати», щоб почати чат.">
            <PixelButton title="ЗНАЙТИ ГРАВЦІВ" icon="search" onPress={() => router.push('/(tabs)/students')} />
          </Empty>
        )}
        {!loading && conversations.length > 0 && shown.length === 0 && <T v="small" style={{ marginTop: 20, textAlign: 'center' }}>Нічого не знайдено</T>}
      </ScrollView>

      <Pressable style={styles.fab} onPress={() => router.push('/(tabs)/students')} accessibilityRole="button" accessibilityLabel="Новий чат: знайти студента">
        <PixelIcon name="plus" color={C.black} size={27} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18, paddingBottom: 110 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { fontFamily: F.bodyBold, fontSize: 11 },
  badge: { backgroundColor: C.pink, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: F.bodyBold, fontSize: 12, color: C.black },
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 62, height: 62, backgroundColor: C.yellow,
    alignItems: 'center', justifyContent: 'center', borderRightWidth: 5, borderBottomWidth: 6, borderColor: '#9C7F00',
  },
});
