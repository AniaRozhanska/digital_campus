import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear } from '../components/arcade/motion';
import { PixelIcon, type IconName } from '../components/arcade/pixel';
import { C } from '../components/arcade/theme';
import { Empty, Panel, PixelButton, ScreenHeader, Segments, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import type { Category } from '../lib/places';
import { refreshQuest, type QuestStep } from '../lib/quest';

// Куди веде кнопка кроку і яка в нього іконка.
const STEP_UI: Record<string, { icon: IconName; go?: () => void; action?: string }> = {
  profile: { icon: 'person', action: 'ПРОФІЛЬ', go: () => router.push('/(tabs)/profile') },
  friends: { icon: 'students', action: 'ЗНАЙТИ', go: () => router.push('/(tabs)/students') },
  chat: { icon: 'chat', action: 'ЧАТИ', go: () => router.push('/(tabs)/chats') },
  visit_study: { icon: 'book', action: 'НА МАПУ', go: () => openMap('Навчання') },
  visit_cafe: { icon: 'cup', action: 'НА МАПУ', go: () => openMap('Кафе') },
  visit_culture: { icon: 'palette', action: 'НА МАПУ', go: () => openMap('Культура') },
  event: { icon: 'star', action: 'ПОДІЇ', go: () => router.push('/events') },
  adventure: { icon: 'play', action: 'АВТОМАТ', go: () => router.push('/slot') },
  graduate: { icon: 'coin' },
};

function openMap(category: Category) {
  router.push({ pathname: '/(tabs)/map', params: { category, t: String(Date.now()) } });
}

// Кампус-квест: одноразові кроки для новачків із монетами за кожен.
export default function QuestScreen() {
  const insets = useSafeAreaInsets();
  const [steps, setSteps] = useState<QuestStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setSteps(await refreshQuest()); setError(''); }
    catch (e) { setError(friendlyError(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const done = steps.filter(s => s.done && s.step !== 'graduate').length;
  const total = steps.filter(s => s.step !== 'graduate').length;
  const earned = steps.filter(s => s.done).reduce((sum, s) => sum + s.reward, 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.yellow} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      <ScreenHeader back title="КАМПУС-КВЕСТ" subtitle="Пройди всі кроки й отримай значок випускника квесту" />
      {loading ? <ActivityIndicator color={C.yellow} size="large" style={{ marginTop: 40 }} />
        : error ? <Empty icon="close" title="ПОМИЛКА" text={error}><PixelButton title="СПРОБУВАТИ ЩЕ" onPress={() => { setLoading(true); void load(); }} /></Empty>
          : (
            <>
              <Panel color={C.yellow} inner={{ gap: 12 }}>
                <View style={styles.row}>
                  <T v="h" color={C.yellow} style={{ flex: 1 }}>{done} / {total} КРОКІВ</T>
                  <View style={styles.row}><PixelIcon name="coin" color={C.yellow} size={16} /><T v="bold" color={C.yellow}>{earned}</T></View>
                </View>
                <Segments value={total ? done / total : 0} count={total || 8} />
                <T v="small">Відмітки на місцях працюють лише поруч із місцем (до 300 м) — відкрий місце на мапі й натисни «Я ТУТ».</T>
              </Panel>
              {steps.map((s, i) => {
                const ui = STEP_UI[s.step] ?? { icon: 'star' as IconName };
                const color = s.done ? C.green : s.step === 'graduate' ? C.pink : C.blue;
                return (
                  <Appear key={s.step} index={i}>
                    <Panel color={color} style={{ marginTop: 12 }} inner={styles.step}>
                      <View style={[styles.icon, { borderColor: color, backgroundColor: s.done ? C.green : C.panelDeep }]}>
                        <PixelIcon name={s.done ? 'check' : ui.icon} color={s.done ? C.black : C.cyan} size={20} />
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <T v="bold" color={s.done ? C.muted : C.text}>{s.title}</T>
                        <T v="tiny" color={C.yellow}>+{s.reward} МОНЕТ</T>
                      </View>
                      {!s.done && ui.go && <PixelButton small title={ui.action ?? 'ДАЛІ'} variant="outline" onPress={ui.go} />}
                    </Panel>
                  </Appear>
                );
              })}
            </>
          )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
