import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampusActions, MuseumsRow, PerksRow, PlaceOfMonth, UpcomingEvents } from '../../components/arcade/campus-extras';
import { AnimatedMascot, Appear, LevelUpOverlay, RewardPop, useCountUp } from '../../components/arcade/motion';
import { PixelIcon, type IconName } from '../../components/arcade/pixel';
import { C, F } from '../../components/arcade/theme';
import { Avatar, DottedLine, Girder, Panel, Segments, T } from '../../components/arcade/ui';
import { useUnreadCount } from '../../hooks/use-unread-count';
import { friendlyError, getMyId, loadFriendLists, type FriendLists } from '../../lib/friends';
import {
  checkIn, levelInfo, loadFriendshipCharge, refreshDailyTasks,
  type DailyTask, type PlayerStats,
} from '../../lib/game';
import { mascotInfo } from '../../lib/mascots';
import { supabase } from '../../lib/supabase';

const LEVELS: { title: string; subtitle: string; icon: IconName; color: string; route: '/(tabs)/map' | '/(tabs)/students' | '/(tabs)/chats' | '/(tabs)/profile' }[] = [
  { title: 'МІСЦЯ', subtitle: 'Карта Львова', icon: 'pin', color: C.orange, route: '/(tabs)/map' },
  { title: 'СТУДЕНТИ', subtitle: 'Нові знайомства', icon: 'students', color: C.cyan, route: '/(tabs)/students' },
  { title: 'ЧАТИ', subtitle: 'Спілкування', icon: 'chat', color: C.pink, route: '/(tabs)/chats' },
  { title: 'ПРОФІЛЬ', subtitle: 'Твоя інформація', icon: 'person', color: C.yellow, route: '/(tabs)/profile' },
];

const pad = (n: number) => String(n).padStart(2, '0');

// 03 / 11 ГОЛОВНА: рахунок гравця, маскот, завдання дня й вибір «рівня».
export default function HomeTab() {
  const insets = useSafeAreaInsets();
  const unread = useUnreadCount();
  const [name, setName] = useState('');
  const [lists, setLists] = useState<FriendLists>({ friends: [], incoming: [], sent: [] });
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [charge, setCharge] = useState(0);
  const [gameError, setGameError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [pop, setPop] = useState({ amount: 0, key: 0 });
  const [levelUp, setLevelUp] = useState(0);
  const lastCoins = useRef<number | null>(null);

  // Анімації нагород: «+N», коли монет стало більше, і святкування нового рівня.
  const showProgress = useCallback(async (me: string, next: PlayerStats) => {
    if (lastCoins.current !== null && next.coins > lastCoins.current) {
      const amount = next.coins - lastCoins.current;
      setPop(p => ({ amount, key: p.key + 1 }));
    }
    lastCoins.current = next.coins;
    const key = `@digital_campus_level_${me}`;
    const { level: now } = levelInfo(next.xp);
    const saved = Number(await AsyncStorage.getItem(key).catch(() => null));
    if (saved && now > saved) setLevelUp(now);
    if (now !== saved) AsyncStorage.setItem(key, String(now)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const me = await getMyId().catch(() => null);
    if (!me) { router.replace('/'); return; }

    const [profile, friends, player, daily, friendship] = await Promise.allSettled([
      supabase.from('profiles').select('name').eq('id', me).maybeSingle(),
      loadFriendLists(),
      checkIn(),
      refreshDailyTasks(),
      loadFriendshipCharge(),
    ]);
    if (profile.status === 'fulfilled') setName(profile.value.data?.name?.trim() || 'Гравець');
    if (friends.status === 'fulfilled') setLists(friends.value);
    if (daily.status === 'fulfilled') setTasks(daily.value);
    if (friendship.status === 'fulfilled') setCharge(friendship.value);
    let latest: PlayerStats | null = null;
    if (player.status === 'fulfilled') {
      latest = player.value;
      setStats(player.value);
      setGameError('');
    } else {
      setGameError(friendlyError(player.reason));
    }
    // Завдання могли нарахувати монети — беремо свіжий рахунок.
    if (daily.status === 'fulfilled' && daily.value.some(t => t.done)) {
      const fresh = await supabase.from('player_stats').select('*').eq('user_id', me).maybeSingle();
      if (fresh.data) { latest = fresh.data as PlayerStats; setStats(latest); }
    }
    if (latest) void showProgress(me, latest);
  }, [showProgress]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const mascot = mascotInfo(stats?.mascot);
  const { level, progress } = levelInfo(stats?.xp ?? 0);
  const coins = useCountUp(stats?.coins);
  const closeLevelUp = useCallback(() => setLevelUp(0), []);
  const firstIncoming = lists.incoming[0];
  const acceptDone = tasks.find(t => t.task === 'accept_request')?.done;

  const speech = firstIncoming
    ? `${firstIncoming.profile.name} чекає на відповідь. Прийми запит${acceptDone ? '' : ' — отримаєш +20 монет'}!`
    : unread > 0
      ? `У тебе ${unread} непрочитаних повідомлень. Не змушуй чекати!`
      : mascot.idle[new Date().getDate() % mascot.idle.length];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={C.yellow} />}
    >
      {/* Рахунок гравця */}
      <View style={styles.scoreRow}>
        <View style={{ flex: 1 }}>
          <T v="tiny" color={C.red}>1UP</T>
          <Text style={styles.playerName} numberOfLines={1}>{(name || 'Гравець').toUpperCase()}</Text>
        </View>
        <Pressable style={styles.counter} onPress={() => router.push('/friends')} accessibilityRole="button" accessibilityLabel={`Друзі: ${lists.friends.length}`}>
          <T v="tiny">ДРУЗІ</T>
          <Text style={[styles.counterValue, { color: C.cyan }]}>{pad(lists.friends.length)}</Text>
        </Pressable>
        <Pressable style={styles.counter} onPress={() => router.push({ pathname: '/friends', params: { tab: 'incoming' } })} accessibilityRole="button" accessibilityLabel={`Запити: ${lists.incoming.length}`}>
          <T v="tiny">ЗАПИТИ</T>
          <Text style={[styles.counterValue, { color: C.pink }]}>{pad(lists.incoming.length)}</Text>
        </Pressable>
      </View>
      <Girder style={{ marginBottom: 18 }} />

      {/* Монети, рівень, серія */}
      <View style={styles.statRow}>
        <View style={[styles.stat, { borderColor: C.yellow }]}>
          <PixelIcon name="coin" color={C.yellow} size={18} />
          <Text style={styles.statText}>{stats ? coins : '—'}</Text>
          <RewardPop amount={pop.amount} popKey={pop.key} />
        </View>
        <View style={[styles.stat, { borderColor: C.cyan, flex: 1.3 }]}>
          <Text style={styles.statText}>РІВ.{level}</Text>
          <View style={{ flex: 1 }}><Segments value={progress} count={5} colors={[C.yellow]} height={10} /></View>
        </View>
        <View style={[styles.stat, { borderColor: C.orange }]}>
          <PixelIcon name="star" color={C.orange} size={18} />
          <Text style={styles.statText}>{stats?.streak ?? 0} дн.</Text>
        </View>
      </View>

      {!!gameError && (
        <Panel color={C.red} style={{ marginBottom: 16 }}>
          <T v="bold" color={C.red}>Ігровий рахунок недоступний</T>
          <T v="small" style={{ marginTop: 4 }}>{gameError}</T>
        </Panel>
      )}

      {/* Маскот */}
      <Panel color={mascot.color} onPress={() => router.push('/heroes')} accessibilityLabel={`Маскот ${mascot.name}. Натисни, щоб змінити героя`} inner={{ alignItems: 'center', paddingTop: 16 }}>
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{speech}</Text>
        </View>
        <View style={styles.bubbleTail} />
        <View style={{ marginVertical: 14 }}><AnimatedMascot mascot={stats?.mascot ?? 'byte'} size={112} accessibilityLabel={`${mascot.name} радіє, коли його натиснути`} /></View>
        <Text style={[styles.mascotName, { color: mascot.color }]}>{mascot.name}</Text>
        <View style={styles.chargeHead}>
          <T v="tiny">ЗАРЯД ДРУЖБИ</T>
          <T v="tiny" color={C.yellow}>{Math.round(charge * 100)}%</T>
        </View>
        <View style={{ alignSelf: 'stretch' }}><Segments value={charge} /></View>
        <T v="small" style={{ textAlign: 'center', marginTop: 10 }}>Заряд падає, якщо довго ні з ким не спілкуватися</T>
      </Panel>

      {/* Сповіщення про новий запит */}
      {firstIncoming && (
        <Pressable
          style={styles.requestCard}
          onPress={() => router.push({ pathname: '/friends', params: { tab: 'incoming' } })}
          accessibilityRole="button"
          accessibilityLabel={`Новий запит у друзі від ${firstIncoming.profile.name}`}
        >
          <Avatar name={firstIncoming.profile.name} url={firstIncoming.profile.avatar_url} color={C.cyan} size={46} />
          <View style={{ flex: 1 }}>
            <T v="tiny" color={C.pink}>НОВИЙ ЗАПИТ!</T>
            <T v="bold" style={{ marginTop: 4 }}>{firstIncoming.profile.name} хоче додати тебе в друзі</T>
          </View>
          <PixelIcon name="play" color={C.pink} size={18} />
        </Pressable>
      )}

      {/* Завдання дня */}
      <View style={styles.sectionHead}>
        <T v="label">ЗАВДАННЯ ДНЯ</T>
        <Pressable onPress={() => router.push('/slot')} hitSlop={10} accessibilityRole="button">
          <T v="label" color={C.pink}>АВТОМАТ ▶</T>
        </Pressable>
      </View>
      {tasks.length === 0 && !gameError && <T v="small">Завантаження завдань…</T>}
      {tasks.map(task => (
        <View key={task.task}>
          <View style={styles.taskRow}>
            <View style={[styles.checkbox, task.done && { backgroundColor: C.cyan, borderColor: C.cyan }]}>
              {task.done ? <PixelIcon name="check" color={C.black} size={14} /> : null}
            </View>
            <T v="body" color={task.done ? C.dim : C.text} style={[{ flex: 1 }, task.done && styles.strike]}>{task.title}</T>
            <PixelIcon name="coin" color={C.yellow} size={14} />
            <Text style={styles.reward}>+{task.reward}</Text>
          </View>
          <DottedLine />
        </View>
      ))}

      {/* Заклад місяця, бонуси, музеї */}
      <CampusActions />
      <UpcomingEvents />
      <PlaceOfMonth />
      <PerksRow />
      <MuseumsRow />

      {/* Обери рівень */}
      <T v="title" style={{ marginTop: 28, marginBottom: 14 }}>ОБЕРИ РІВЕНЬ</T>
      <View style={styles.grid}>
        {LEVELS.map((item, i) => (
          <Appear key={item.title} index={i} style={styles.tile}>
            <Panel color={item.color} inner={{ minHeight: 132, gap: 6 }} onPress={() => router.push(item.route)} accessibilityLabel={`${item.title}: ${item.subtitle}`}>
              <PixelIcon name={item.icon} color={item.color} size={27} />
              <T v="tiny" style={{ marginTop: 8 }}>РІВЕНЬ {i + 1}</T>
              <T v="h" color={item.color}>{item.title}</T>
              <T v="small">{item.subtitle}</T>
            </Panel>
          </Appear>
        ))}
      </View>
      <LevelUpOverlay level={levelUp} visible={levelUp > 0} onClose={closeLevelUp} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18, paddingBottom: 40 },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginBottom: 10 },
  playerName: { fontFamily: F.display, fontSize: 16, color: C.text, marginTop: 6 },
  counter: { alignItems: 'center', minWidth: 52, minHeight: 44, justifyContent: 'flex-end' },
  counterValue: { fontFamily: F.display, fontSize: 16, marginTop: 6 },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  stat: { flex: 1, borderWidth: 3, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8, minHeight: 44 },
  statText: { fontFamily: F.bodyBold, fontSize: 13, color: C.text },
  bubble: { backgroundColor: C.white, padding: 12, alignSelf: 'stretch', borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#9898C8' },
  bubbleText: { fontFamily: F.bodyBold, fontSize: 14, lineHeight: 19, color: C.black },
  bubbleTail: { width: 10, height: 10, backgroundColor: C.white, marginTop: -2 },
  mascotName: { fontFamily: F.display, fontSize: 14, marginBottom: 14 },
  chargeHead: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginBottom: 8 },
  requestCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 12,
    borderWidth: 3, borderColor: C.pink, backgroundColor: '#1A0F2E', borderRadius: 4,
  },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 6 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  checkbox: { width: 26, height: 26, borderWidth: 3, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center' },
  strike: { textDecorationLine: 'line-through' },
  reward: { fontFamily: F.bodyBold, fontSize: 13, color: C.yellow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '46%', flexGrow: 1 },
});
