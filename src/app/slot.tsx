import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../components/arcade/pixel';
import { ACCENTS, C, F } from '../components/arcade/theme';
import { Panel, PixelButton, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import {
  checkIn, completeAdventure, hasFreeSpin, loadCurrentAdventure, spinAdventure, SPIN_COST,
  type Adventure, type PlayerStats,
} from '../lib/game';

// Значення, які «крутяться» на барабанах під час анімації.
const REEL_PLACES = ['URBAN', 'КАВА', 'ПАРК', 'ЛЕВ', 'МЕДІА', 'SENSE', 'СПОРТ'];
const REEL_BONUS = ['×1', '×2', '×3'];
const REEL_WHO = ['Друг', 'Новий знайомий', 'Студент зі спільним інтересом', 'Хтось новий'];
const pickRandom = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

const shortPlace = (name: string) => name.replace(/ бібліотека| Lviv|«|»/g, '').split(' ')[0].toUpperCase();

// 12 АВТОМАТ ПРИГОД: обирає місце, компанію й бонус. Пригода зараховується позначкою «Я на місці».
export default function SlotScreen() {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [adventure, setAdventure] = useState<Adventure | null>(null);
  const [reels, setReels] = useState({ place: '???', bonus: '×?', who: '???' });
  const [spinning, setSpinning] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([checkIn(), loadCurrentAdventure()]);
      setStats(s);
      setAdventure(a);
      if (a) setReels({ place: shortPlace(a.place_name), bonus: `×${a.bonus}`, who: a.companion });
      setError('');
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const free = hasFreeSpin(stats);
  const canAfford = free || (stats?.coins ?? 0) >= SPIN_COST;

  const spin = async () => {
    if (spinning || !stats) return;
    if (!canAfford) { Alert.alert('Не вистачає монет', `Прокрутка коштує ${SPIN_COST} монет. Виконуй завдання дня, щоб заробити.`); return; }
    setSpinning(true);
    // Поки сервер обирає пригоду — барабани крутяться.
    timer.current = setInterval(() => {
      setReels({ place: pickRandom(REEL_PLACES), bonus: pickRandom(REEL_BONUS), who: pickRandom(REEL_WHO) });
    }, 90);
    const started = Date.now();
    try {
      const result = await spinAdventure();
      await new Promise(r => setTimeout(r, Math.max(0, 1300 - (Date.now() - started))));
      setAdventure(result);
      setReels({ place: shortPlace(result.place_name), bonus: `×${result.bonus}`, who: result.companion });
      setStats(await checkIn());
    } catch (e) {
      setReels({ place: '???', bonus: '×?', who: '???' });
      Alert.alert('Автомат зламався', friendlyError(e));
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setSpinning(false);
    }
  };

  const complete = async () => {
    if (!adventure || completing) return;
    setCompleting(true);
    try {
      const s = await completeAdventure(adventure.id);
      setStats(s);
      setAdventure({ ...adventure, completed_at: new Date().toISOString() });
      Alert.alert('Пригоду пройдено!', `+${10 * adventure.bonus} монет`);
    } catch (e) {
      Alert.alert('Помилка', friendlyError(e));
    } finally {
      setCompleting(false);
    }
  };

  const coinBadge = (
    <View style={styles.coins} accessible accessibilityLabel={`Монети: ${stats?.coins ?? 0}`}>
      <PixelIcon name="coin" color={C.yellow} size={18} />
      <Text style={styles.coinText}>{stats?.coins ?? '—'}</Text>
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 30 }]}>
      <ScreenHeader back title={'АВТОМАТ\nПРИГОД'} right={coinBadge} />
      {!!error && <T v="small" color={C.red} style={{ marginBottom: 12 }}>{error}</T>}

      <Panel color={C.pink} inner={{ gap: 14 }}>
        <View style={styles.lights}>
          {Array.from({ length: 14 }, (_, i) => <View key={i} style={[styles.light, { backgroundColor: ACCENTS[i % 3] }]} />)}
        </View>
        <T v="small">1 безкоштовна прокрутка на день, далі — {SPIN_COST} монет</T>

        <View style={styles.machine}>
          <View style={{ flex: 1, gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={styles.reel}>
                <T v="tiny" color="#55557A">МІСЦЕ</T>
                <Text style={styles.reelText} numberOfLines={1}>{reels.place}</Text>
              </View>
              <View style={styles.reel}>
                <T v="tiny" color="#55557A">БОНУС</T>
                <Text style={styles.reelText}>{reels.bonus}</Text>
              </View>
            </View>
            <View style={styles.reel}>
              <T v="tiny" color="#55557A">З КИМ</T>
              <Text style={[styles.reelText, { fontFamily: F.bodyBold, fontSize: 14, lineHeight: 18, textAlign: 'center' }]} numberOfLines={2}>{reels.who}</Text>
            </View>
          </View>
          <View style={styles.lever} accessible={false}>
            <View style={[styles.knob, spinning && { marginTop: 70 }]} />
            <View style={styles.stick} />
          </View>
        </View>

        <PixelButton
          title={spinning ? 'КРУТИТЬСЯ…' : free ? 'ТЯГНИ ВАЖІЛЬ' : `ТЯГНИ · ${SPIN_COST}`}
          icon="play"
          onPress={() => void spin()}
          disabled={spinning || !stats}
        />
      </Panel>

      <T v="label" style={{ marginTop: 24, marginBottom: 12 }}>МОЯ ПРИГОДА</T>
      {adventure ? (
        <Panel inner={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <T v="h" style={{ flex: 1 }}>{adventure.place_name}</T>
            <T v="label" color={C.yellow}>×{adventure.bonus}</T>
          </View>
          <T v="body" color={C.muted}>
            Сходи туди разом із компанією: {adventure.companion.toLowerCase()}. Коли будеш на місці — познач це й отримай {10 * adventure.bonus} монет.
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T v="tiny">ПОЗНАЧКА</T>
            <View style={[styles.mark, adventure.completed_at && { backgroundColor: C.cyan }]} />
            <T v="tiny">{adventure.completed_at ? '1/1' : '0/1'}</T>
          </View>
          {adventure.completed_at
            ? <T v="label" color={C.green}>ПРИГОДУ ПРОЙДЕНО ✓</T>
            : <PixelButton small title="Я НА МІСЦІ" icon="pin" variant="cyan" loading={completing} onPress={() => void complete()} />}
        </Panel>
      ) : (
        <T v="small">Тягни важіль, щоб отримати першу пригоду.</T>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 3, borderColor: C.yellow, paddingHorizontal: 10, minHeight: 44 },
  coinText: { fontFamily: F.bodyBold, fontSize: 15, color: C.text },
  lights: { flexDirection: 'row', justifyContent: 'space-between' },
  light: { width: 9, height: 9 },
  machine: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  reel: { flex: 1, backgroundColor: C.white, borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#9898C8', padding: 10, alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 72 },
  reelText: { fontFamily: F.display, fontSize: 13, color: C.black },
  lever: { width: 28, alignItems: 'center' },
  knob: { width: 24, height: 24, backgroundColor: C.red, borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#8A1020' },
  stick: { width: 8, flex: 1, backgroundColor: '#8A8FC8' },
  mark: { width: 18, height: 18, borderWidth: 3, borderColor: C.cyan },
});
