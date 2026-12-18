import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedMascot } from '../components/arcade/motion';
import { C } from '../components/arcade/theme';
import { DotTrail, Panel, PixelButton, ScreenHeader, T, Tag } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { checkIn, chooseMascot, type MascotId } from '../lib/game';
import { MASCOTS } from '../lib/mascots';

// 13 ОБЕРИ ГЕРОЯ: власні піксельні маскоти. Обраний герой живе на головній.
export default function HeroesScreen() {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<MascotId | null>(null);
  const [busy, setBusy] = useState<MascotId | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    // checkIn створює рахунок гравця, якщо його ще немає.
    checkIn()
      .then(stats => { if (active) { setCurrent(stats.mascot); setError(''); } })
      .catch(e => { if (active) setError(friendlyError(e)); });
    return () => { active = false; };
  }, []));

  const pick = async (id: MascotId) => {
    if (busy) return;
    setBusy(id);
    try {
      await chooseMascot(id);
      setCurrent(id);
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Не вдалося обрати героя', friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 30 }]}>
      <ScreenHeader back title="ОБЕРИ ГЕРОЯ" />
      <T v="body" color={C.muted}>Обраний герой живе на головній і підказує, що робити далі.</T>
      <DotTrail count={8} active={7} style={{ width: 150, alignSelf: 'flex-end', marginVertical: 18 }} />
      {!!error && <T v="small" color={C.red} style={{ marginBottom: 12 }}>{error}</T>}

      {MASCOTS.map(m => {
        const chosen = current === m.id;
        return (
          <Panel key={m.id} color={m.color} style={{ marginBottom: 16 }} inner={{ gap: 14 }}>
            <View style={styles.row}>
              <View style={styles.sprite}><AnimatedMascot mascot={m.id} size={96} idle={chosen} accessibilityLabel={`${m.name} — натисни, щоб привітатися`} /></View>
              <View style={{ flex: 1, gap: 6 }}>
                <T v="h" color={m.color}>{m.name}</T>
                <T v="bold">{m.role}</T>
                <T v="small">{m.about}</T>
                {chosen
                  ? <Tag label="ОБРАНО" color={m.color} filled />
                  : <PixelButton small title="ОБРАТИ" variant="outline" color={m.color} loading={busy === m.id} disabled={!!busy || !!error} onPress={() => void pick(m.id)} style={{ alignSelf: 'flex-start', minHeight: 40 }} />}
              </View>
            </View>
            <View style={styles.quote}>
              <T v="label" color={m.color}>›</T>
              <View style={styles.quoteBox}><T v="bold" style={{ fontSize: 13 }}>{m.idle[0]}</T></View>
            </View>
          </Panel>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  sprite: { width: 112, height: 112, backgroundColor: C.panelDeep, alignItems: 'center', justifyContent: 'center' },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quoteBox: { flex: 1, borderWidth: 2, borderColor: C.blue, padding: 10 },
});
