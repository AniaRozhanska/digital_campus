import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedMascot, Appear } from '../components/arcade/motion';
import { PixelIcon } from '../components/arcade/pixel';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { pickFood, tierFor, jokeFor, type FoodPlace } from '../lib/food';
import { checkIn, type MascotId } from '../lib/game';

const mapsUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// «Куди піти поїсти?»: скільки вас і скільки грошей — і маскот підкаже заклади (і пожартує).
export default function FoodScreen() {
  const insets = useSafeAreaInsets();
  const [people, setPeople] = useState(2);
  const [money, setMoney] = useState('');
  const [mascot, setMascot] = useState<MascotId>('byte');
  const [seed, setSeed] = useState(0);
  const [shown, setShown] = useState<{ people: number; money: number } | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    checkIn().then(s => { if (active) setMascot(s.mascot); }).catch(() => {});
    return () => { active = false; };
  }, []));

  const result = useMemo(() => (shown ? pickFood(shown.people, shown.money) : null), [shown]);
  const tier = result ? tierFor(result.perPerson) : null;

  const search = () => {
    const sum = Number(money.replace(/[^\d]/g, ''));
    if (!sum) { Alert.alert('Скільки грошей?', 'Введи суму на всю компанію, наприклад 500.'); return; }
    setSeed(Date.now());
    setShown({ people, money: sum });
  };

  const open = (p: FoodPlace) => void Linking.openURL(mapsUrl(p.query)).catch(() => Alert.alert('Помилка', 'Не вдалося відкрити карту.'));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="КУДИ ПОЇСТИ?" subtitle="Скажи, скільки вас і який бюджет" />

        <Panel inner={{ gap: 18, padding: 18 }}>
          <View style={{ gap: 10 }}>
            <T v="label">СКІЛЬКИ ВАС</T>
            <View style={styles.stepper}>
              <Pressable onPress={() => setPeople(p => Math.max(1, p - 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Менше людей">
                <T v="h" color={C.black}>−</T>
              </Pressable>
              <T v="title" style={{ minWidth: 60, textAlign: 'center' }}>{people}</T>
              <Pressable onPress={() => setPeople(p => Math.min(20, p + 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Більше людей">
                <T v="h" color={C.black}>+</T>
              </Pressable>
              <PixelIcon name="students" color={C.cyan} size={22} />
            </View>
          </View>
          <PixelInput label="СКІЛЬКИ ГРОШЕЙ НА ВСІХ, ГРН" placeholder="Наприклад, 500" value={money} keyboardType="number-pad" maxLength={6}
            onChangeText={setMoney} onSubmitEditing={search} returnKeyType="search" />
          <PixelButton title="ЗНАЙТИ ЗАКЛАДИ" icon="search" onPress={search} />
        </Panel>

        {result && tier && (
          <>
            <Appear index={0}>
              <View style={styles.mascotRow}>
                <AnimatedMascot mascot={mascot} size={72} idle />
                <View style={[styles.bubble, tier === 'broke' && { borderColor: C.orange }]}>
                  <T v="bold" color={tier === 'broke' ? C.orange : C.cyan}>{jokeFor(tier, mascot, seed)}</T>
                </View>
              </View>
            </Appear>
            <T v="small" style={{ textAlign: 'center', marginBottom: 6 }}>
              ≈ {Math.floor(result.perPerson)} грн на людину
            </T>

            {result.fits.map((p, i) => (
              <Appear key={p.id} index={i + 1}>
                <Panel color={i === 0 ? C.yellow : C.blue} style={{ marginTop: 12 }} inner={{ gap: 8 }} onPress={() => open(p)} accessibilityLabel={`${p.name}, приблизно ${p.perPerson} гривень на людину. Відкрити на карті`}>
                  <View style={styles.row}>
                    <T v="h" color={i === 0 ? C.yellow : C.text} style={{ flex: 1 }}>{p.name}</T>
                    {i === 0 && <T v="tiny" color={C.yellow}>★ НАЙКРАЩЕ</T>}
                  </View>
                  <T v="small" color={C.text}>{p.kind}</T>
                  <View style={styles.row}>
                    <PixelIcon name="coin" color={C.yellow} size={14} />
                    <T v="small" style={{ flex: 1 }}>~{p.perPerson} грн/особа · разом ~{p.perPerson * shown!.people} грн</T>
                    <T v="tiny" color={C.cyan}>КАРТА ↗</T>
                  </View>
                </Panel>
              </Appear>
            ))}

            {result.almost.length > 0 && (
              <>
                <T v="tiny" style={{ marginTop: 18 }}>ТРОХИ НЕ ВИСТАЧАЄ</T>
                {result.almost.map(p => (
                  <Panel key={p.id} color={C.dim} style={{ marginTop: 10 }} inner={{ gap: 4 }} onPress={() => open(p)}>
                    <T v="bold" color={C.muted}>{p.name}</T>
                    <T v="small">Ще ~{Math.ceil(p.perPerson * shown!.people - shown!.money)} грн — і можна йти</T>
                  </Panel>
                ))}
              </>
            )}

            <T v="small" style={{ marginTop: 18, fontSize: 11, textAlign: 'center' }}>
              Ціни орієнтовні — перевір меню закладу перед походом.
            </T>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: 48, height: 48, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center', borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#B89400' },
  mascotRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 24, marginBottom: 8 },
  bubble: { flex: 1, borderWidth: 3, borderColor: C.cyan, backgroundColor: C.panel, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
