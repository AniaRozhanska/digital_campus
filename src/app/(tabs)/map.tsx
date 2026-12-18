import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoogleMap } from '../../components/arcade/map-view';
import { PixelIcon } from '../../components/arcade/pixel';
import { CATEGORY_STYLE } from '../../components/arcade/place-style';
import { C } from '../../components/arcade/theme';
import { Chip, DottedLine, Empty, IconButton, PixelButton, PixelInput, T } from '../../components/arcade/ui';
import { googleEmbedUrl, matchScore, searchLviv, type FoundPlace } from '../../lib/place-search';
import { friendlyError } from '../../lib/friends';
import { CATEGORIES, PLACES, placeById, type Category, type Place } from '../../lib/places';
import { checkInAt } from '../../lib/quest';

const STORAGE_KEY = '@digital_campus_saved_places_v1';

type MapTarget = { label: string; url: string };
const CITY: MapTarget = { label: 'Львів', url: googleEmbedUrl({ query: 'Львів', zoom: 13 }) };
const placeTarget = (p: Place): MapTarget => ({ label: p.name, url: googleEmbedUrl({ query: `${p.name}, ${p.address}` }) });

const routeUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// 09 МАПА: карта Google, наші перевірені місця й пошук по всьому Львову за частиною назви.
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ place?: string; category?: string; t?: string }>();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'Усі' | Category>('Усі');
  const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [checkingIn, setCheckingIn] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Place | null>(null);
  const [target, setTarget] = useState<MapTarget>(CITY);
  const [found, setFound] = useState<FoundPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!active || !raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) setSaved(parsed.filter((x): x is string => typeof x === 'string'));
    }).catch(() => {}).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  // Перехід з головної: «Заклад місяця» відкриває місце, бонус — категорію.
  // Оновлюємо стан під час рендеру, коли змінилися параметри (рекомендований React спосіб замість ефекту).
  const paramsKey = `${params.place ?? ''}|${params.category ?? ''}|${params.t ?? ''}`;
  const [seenParams, setSeenParams] = useState('||');
  if (paramsKey !== seenParams) {
    setSeenParams(paramsKey);
    const place = placeById(params.place);
    if (place) {
      setCategory('Усі');
      setTarget({ label: place.name, url: googleEmbedUrl({ query: `${place.name}, ${place.address}` }) });
      setSelected(place);
    } else if (params.category && CATEGORIES.includes(params.category as Category)) {
      setCategory(params.category as Category);
      setOnlySaved(false);
    }
  }

  // Пошук по Львову: чекаємо, поки користувач перестане друкувати, і скасовуємо застарілі запити.
  const trimmed = query.trim();
  useEffect(() => {
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      setSearchError('');
      searchLviv(trimmed, controller.signal)
        .then(setFound)
        .catch(e => { if (!controller.signal.aborted) { setFound([]); setSearchError(e instanceof Error ? e.message : 'Пошук недоступний'); } })
        .finally(() => { if (!controller.signal.aborted) setSearching(false); });
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [trimmed]);

  const filtered = useMemo(() => PLACES
    .filter(p => (category === 'Усі' || p.category === category) && (!onlySaved || saved.includes(p.id)))
    .map(p => ({ p, score: matchScore(query, p.name, p.aliases ?? '', p.address, p.category) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(x => x.p), [query, category, onlySaved, saved]);

  // Не показуємо в «У Львові» те, що вже є в нашому списку.
  const extra = useMemo(() => {
    if (trimmed.length < 2) return [];
    const ours = PLACES.map(p => p.name.toLocaleLowerCase('uk-UA'));
    return found.filter(f => !ours.some(n => n.includes(f.name.toLocaleLowerCase('uk-UA')) || f.name.toLocaleLowerCase('uk-UA').includes(n)));
  }, [found, trimmed]);

  const showOnMap = (next: MapTarget) => {
    setTarget(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const openPlace = (p: Place) => {
    setTarget(placeTarget(p));
    setSelected(p);
  };

  const toggleSaved = async (id: string) => {
    if (!loaded) return;
    const previous = saved;
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
    setSaved(next);
    try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setSaved(previous); Alert.alert('Помилка', 'Не вдалося зберегти обране.'); }
  };

  const openUrl = async (url: string) => {
    try { await Linking.openURL(url); }
    catch { Alert.alert('Помилка', 'Не вдалося відкрити посилання.'); }
  };


  // «Я тут»: відмітка для кампус-квесту, працює лише поруч із місцем.
  const checkIn = async (place: Place) => {
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      const result = await checkInAt(place);
      if (result.ok) {
        Alert.alert('Відмітку зараховано! ✓', `Ти за ${result.distance} м від місця. Глянь прогрес у кампус-квесті.`, [
          { text: 'Добре', style: 'cancel' },
          { text: 'До квесту', onPress: () => { setSelected(null); router.push('/quest'); } },
        ]);
      } else {
        const km = result.distance >= 1000 ? `${(result.distance / 1000).toFixed(1)} км` : `${result.distance} м`;
        Alert.alert('Ще не тут', `До місця ${km}. Підійди ближче (до 300 м) і спробуй знову.`);
      }
    } catch (e) {
      Alert.alert('Не вдалося відмітитися', friendlyError(e));
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]}>
        <View style={styles.head}>
          <T v="title" style={{ flex: 1 }}>МІСЦЯ</T>
          <T v="label" color={C.orange}>ЛЬВІВ</T>
          <IconButton
            icon="star"
            label={onlySaved ? 'Показати всі місця' : 'Показати лише улюблені'}
            color={onlySaved ? C.black : C.yellow}
            border={C.yellow}
            filled={onlySaved}
            onPress={() => setOnlySaved(v => !v)}
          />
        </View>

        <PixelInput
          icon="search"
          placeholder="Кафе, університет, «політех», «копальня»…"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          style={{ marginBottom: 14 }}
        />

        <PixelButton title="КУДИ ПІТИ ПОЇСТИ?" icon="cup" variant="pink" style={{ marginBottom: 14 }} onPress={() => router.push('/food')} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
          {CATEGORIES.map(c => <Chip key={c} label={c} active={category === c} color={C.orange} onPress={() => setCategory(c)} />)}
        </ScrollView>

        <View style={styles.mapFrame}>
          <View style={styles.mapInner}>
            <GoogleMap url={target.url} onError={() => Alert.alert('Карта недоступна', 'Перевір інтернет або скористайся списком місць.')} />
          </View>
          <View style={styles.mapBar}>
            <PixelIcon name="pin" color={C.cyan} size={14} />
            <T v="small" color={C.text} numberOfLines={1} style={{ flex: 1 }}>{target.label}</T>
            {target !== CITY && (
              <Pressable onPress={() => setTarget(CITY)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Показати весь Львів">
                <T v="tiny" color={C.yellow}>ВЕСЬ ЛЬВІВ</T>
              </Pressable>
            )}
          </View>
        </View>

        <T v="tiny" style={{ marginBottom: 6 }}>{onlySaved ? 'УЛЮБЛЕНІ' : trimmed ? 'ЗБІГИ В ПЕРЕВІРЕНИХ' : 'ПЕРЕВІРЕНІ ЛОКАЦІЇ'} · {filtered.length}</T>

        {filtered.length === 0 && !trimmed && <Empty icon="pin" title="НІЧОГО НЕМАЄ" text={onlySaved ? 'Натисни ★ біля місця, щоб додати його в улюблені.' : 'Спробуй іншу категорію.'} />}
        {filtered.length === 0 && !!trimmed && <T v="small" style={{ marginVertical: 8 }}>У перевіреному списку немає збігів — дивись результати по всьому Львову нижче.</T>}

        {filtered.map(p => {
          const s = CATEGORY_STYLE[p.category];
          const isSaved = saved.includes(p.id);
          return (
            <View key={p.id}>
              <View style={styles.place}>
                <Pressable style={styles.placeMain} onPress={() => openPlace(p)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.address}`}>
                  <View style={[styles.placeIcon, { borderColor: s.color }]}><PixelIcon name={s.icon} color={s.color} size={22} /></View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <T v="bold">{p.name}</T>
                    <T v="small" numberOfLines={1}>{p.address.replace(/, Львів$/, '')}</T>
                  </View>
                </Pressable>
                <Pressable onPress={() => void toggleSaved(p.id)} hitSlop={10} style={styles.star} accessibilityRole="button" accessibilityLabel={isSaved ? 'Прибрати з улюблених' : 'Додати в улюблені'} accessibilityState={{ selected: isSaved }}>
                  <PixelIcon name="star" color={isSaved ? C.yellow : '#3A3A7A'} size={22} />
                </Pressable>
              </View>
              <DottedLine />
            </View>
          );
        })}

        {trimmed.length >= 2 && !onlySaved && (
          <>
            <View style={styles.sectionHead}>
              <T v="tiny" color={C.pink}>У ЛЬВОВІ · OPENSTREETMAP</T>
              {searching && <ActivityIndicator color={C.pink} size="small" />}
            </View>
            {!!searchError && <T v="small" color={C.red}>{searchError}</T>}
            {!searching && !searchError && extra.length === 0 && <T v="small">Нічого не знайдено. Спробуй інше слово або частину назви.</T>}
            {extra.filter(f => category === 'Усі' || f.kind === category).map(f => {
              const s = CATEGORY_STYLE[f.kind];
              return (
                <View key={f.id}>
                  <View style={styles.place}>
                    <Pressable style={styles.placeMain} onPress={() => showOnMap({ label: f.name, url: googleEmbedUrl({ lat: f.lat, lon: f.lon, zoom: 17 }) })} accessibilityRole="button" accessibilityLabel={`Показати на карті: ${f.name}`}>
                      <View style={[styles.placeIcon, { borderColor: s.color }]}><PixelIcon name={s.icon} color={s.color} size={22} /></View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <T v="bold">{f.name}</T>
                        <T v="small" numberOfLines={1}>{f.address}</T>
                      </View>
                    </Pressable>
                    <Pressable onPress={() => void openUrl(routeUrl(`${f.lat},${f.lon}`))} hitSlop={10} style={styles.star} accessibilityRole="button" accessibilityLabel={`Маршрут до ${f.name}`}>
                      <PixelIcon name="route" color={C.cyan} size={22} />
                    </Pressable>
                  </View>
                  <DottedLine />
                </View>
              );
            })}
          </>
        )}

        <T v="small" style={{ textAlign: 'center', marginTop: 16, fontSize: 11 }}>
          Дані про локації можуть змінюватися. Перед відвідуванням перевір графік і умови доступу.
        </T>
      </ScrollView>

      <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelected(null)} accessibilityLabel="Закрити" />
          {selected && (
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 12, borderColor: CATEGORY_STYLE[selected.category].color }]}>
              <View style={styles.sheetHead}>
                <View style={[styles.placeIcon, { borderColor: CATEGORY_STYLE[selected.category].color }]}>
                  <PixelIcon name={CATEGORY_STYLE[selected.category].icon} color={CATEGORY_STYLE[selected.category].color} size={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="h" color={C.yellow}>{selected.name}</T>
                  <T v="tiny" color={CATEGORY_STYLE[selected.category].color} style={{ marginTop: 6 }}>{selected.category.toUpperCase()}</T>
                </View>
                <IconButton icon="close" label="Закрити" color={C.muted} size={40} onPress={() => setSelected(null)} />
              </View>
              <T v="body" color={C.muted} style={{ marginTop: 14 }}>{selected.description}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginBottom: 18 }}>
                <PixelIcon name="pin" color={C.cyan} size={14} />
                <T v="bold" style={{ flex: 1 }}>{selected.address}</T>
              </View>
              <PixelButton title="МАРШРУТ" icon="route" onPress={() => void openUrl(routeUrl(`${selected.name}, ${selected.address}`))} />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <PixelButton small title="Я ТУТ" icon="check" variant="cyan" style={{ flex: 1 }} loading={checkingIn} onPress={() => void checkIn(selected)} />
                <PixelButton small title="ПОДІЯ ТУТ" icon="plus" variant="outline" color={C.pink} style={{ flex: 1 }}
                  onPress={() => { setSelected(null); router.push({ pathname: '/event-new', params: { place: selected.id } }); }} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <PixelButton small title="НА КАРТІ" icon="pin" variant="outline" style={{ flex: 1 }} onPress={() => { showOnMap(placeTarget(selected)); setSelected(null); }} />
                <PixelButton small title={saved.includes(selected.id) ? 'В УЛЮБЛЕНИХ' : 'В УЛЮБЛЕНІ'} icon="star" variant="outline" color={C.yellow} style={{ flex: 1 }} onPress={() => void toggleSaved(selected.id)} />
              </View>
              <Pressable onPress={() => void openUrl(selected.source)} hitSlop={10} style={{ alignSelf: 'center', marginTop: 16 }} accessibilityRole="link">
                <T v="tiny" color={C.cyan}>ДЖЕРЕЛО ІНФОРМАЦІЇ ↗</T>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  chipsScroll: { marginHorizontal: -18 },
  chips: { paddingHorizontal: 18, gap: 8 },
  mapFrame: { borderWidth: 3, borderColor: C.blue, borderRadius: 12, padding: 3, marginVertical: 16 },
  mapInner: { height: 300, borderWidth: 2, borderColor: C.blue, borderRadius: 8, overflow: 'hidden', backgroundColor: C.panelDeep },
  mapBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  placeMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  placeIcon: { width: 50, height: 50, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelDeep },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#000000AA' },
  sheet: { backgroundColor: C.panel, borderTopWidth: 3, padding: 20 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
