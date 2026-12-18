import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../components/arcade/theme';
import { Avatar, DotTrail, Empty, IconButton, Panel, PixelButton, ScreenHeader, T, Tag } from '../components/arcade/ui';
import {
  deleteRequest, friendlyError, loadFriendLists, respondToRequest,
  type FriendEntry, type FriendLists,
} from '../lib/friends';

type Tab = 'friends' | 'incoming' | 'sent';
const EMPTY: FriendLists = { friends: [], incoming: [], sent: [] };
const pad = (n: number) => String(n).padStart(2, '0');

const TABS: { key: Tab; label: string; color: string }[] = [
  { key: 'friends', label: 'МОЇ', color: C.cyan },
  { key: 'incoming', label: 'ВХІДНІ', color: C.pink },
  { key: 'sent', label: 'НАДІСЛАНІ', color: C.yellow },
];

const subtitleOf = (e: FriendEntry) =>
  [e.profile.specialty, e.profile.course && `${e.profile.course} курс`].filter(Boolean).join(' · ') || e.profile.university || 'Студент';

// 06 ДРУЗІ: вкладки «Мої», «Вхідні», «Надіслані»; прийняти або відхилити запит.
export default function FriendsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'incoming' || params.tab === 'sent' ? params.tab : 'friends');
  const [lists, setLists] = useState<FriendLists>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');

  const reload = useCallback(async () => {
    try {
      setLists(await loadFriendLists());
      setLoadError('');
    } catch (error) {
      setLoadError(friendlyError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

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
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
    } finally {
      await reload();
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
  const goChat = (id: string) => router.push({ pathname: '/chat/[id]', params: { id } });
  const current = lists[tab];
  const color = TABS.find(t => t.key === tab)!.color;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 30 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={C.yellow} />}
    >
      <ScreenHeader back title="ДРУЗІ" />

      <View style={styles.tabs}>
        {TABS.map(t => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, { borderColor: active ? t.color : C.blue, backgroundColor: active ? t.color : C.panelDeep }]}
            >
              <Text style={[styles.tabLabel, { color: active ? C.black : C.muted }]}>{t.label}</Text>
              <Text style={[styles.tabCount, { color: active ? C.black : C.text }]}>{pad(lists[t.key].length)}</Text>
            </Pressable>
          );
        })}
      </View>

      {loading && <ActivityIndicator color={C.yellow} style={{ marginTop: 30 }} />}
      {!!loadError && <T v="small" color={C.red} style={{ marginBottom: 12 }}>{loadError}</T>}

      {!loading && current.length === 0 && (
        <Empty
          icon={tab === 'friends' ? 'students' : tab === 'incoming' ? 'heart' : 'play'}
          title={tab === 'friends' ? 'ПОКИ НЕМАЄ ДРУЗІВ' : tab === 'incoming' ? 'НЕМАЄ ЗАПИТІВ' : 'НІЧОГО НЕ НАДІСЛАНО'}
          text={tab === 'friends' ? 'Знайди студентів зі спільними інтересами й додай їх у друзі.' : undefined}
        />
      )}

      {current.map(entry => {
        const busy = busyId === entry.request.id;
        return (
          <Panel key={entry.request.id} color={color} style={{ marginBottom: 14 }} inner={{ gap: 14 }}>
            <Pressable style={styles.person} onPress={() => goStudent(entry.profile.id)} accessibilityRole="button" accessibilityLabel={`Профіль: ${entry.profile.name}`}>
              <Avatar name={entry.profile.name} url={entry.profile.avatar_url} color={color} size={50} />
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bold" numberOfLines={1}>{entry.profile.name}</T>
                <T v="small" numberOfLines={1}>{subtitleOf(entry)}</T>
              </View>
              {tab === 'sent' && <Tag label="ОЧІКУЄ" color={C.yellow} />}
              {tab === 'friends' && <Tag label="ДРУЗІ" color={C.cyan} filled />}
            </Pressable>

            {tab === 'incoming' && (
              <View style={styles.actions}>
                <PixelButton small title="ПРИЙНЯТИ" icon="check" variant="cyan" style={{ flex: 1 }} loading={busy} onPress={() => void accept(entry)} />
                <IconButton icon="close" label={`Відхилити запит від ${entry.profile.name}`} color={C.red} border={C.red} size={50} onPress={() => void decline(entry)} />
              </View>
            )}
            {tab === 'friends' && (
              <View style={styles.actions}>
                <PixelButton small title="НАПИСАТИ" icon="chat" variant="outline" style={{ flex: 1 }} onPress={() => goChat(entry.profile.id)} />
                <IconButton icon="trash" label={`Видалити ${entry.profile.name} з друзів`} color={C.red} border={C.red} size={50} onPress={() => remove(entry)} />
              </View>
            )}
            {tab === 'sent' && (
              <PixelButton small title="СКАСУВАТИ ЗАПИТ" icon="close" variant="danger" loading={busy} onPress={() => void cancel(entry)} />
            )}
          </Panel>
        );
      })}

      <DotTrail count={13} active={6} style={{ marginTop: 26, marginBottom: 22 }} />
      <PixelButton title="ЗНАЙТИ ГРАВЦІВ" icon="search" variant="outline" color={C.yellow} onPress={() => router.push('/(tabs)/students')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  tab: { flex: 1, borderWidth: 3, alignItems: 'center', paddingVertical: 10, gap: 6 },
  tabLabel: { fontFamily: F.bodyBold, fontSize: 11, letterSpacing: 1 },
  tabCount: { fontFamily: F.display, fontSize: 14 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
