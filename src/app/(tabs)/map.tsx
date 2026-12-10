import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, useColorScheme, Linking, Alert, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

type Category = 'Кафе' | 'Навчання' | 'Відпочинок' | 'Спорт';
type Place = { id: string; name: string; category: Category; address: string; description: string; source: string; icon: keyof typeof Ionicons.glyphMap; };

// Назви та адреси взяті з lviv.travel та перевірених картографічних довідників (листопад 2026).
// Графік, ціни, доступність місць і зручностей навмисно не заявляються без поточної перевірки.
const PLACES: Place[] = [
  { id: 'coffee-mine', name: 'Львівська копальня кави', category: 'Кафе', address: 'пл. Ринок, 10, Львів', description: 'Кав’ярня з тематичним підземним простором у центрі міста.', source: 'https://lviv.travel/ua/news/kaviarni-lvova', icon: 'cafe-outline' },
  { id: 'grand-cafe', name: 'Grand Cafe Leopolis', category: 'Кафе', address: 'пл. Ринок, 1, Львів', description: 'Кав’ярня на площі Ринок.', source: 'https://lviv.travel/ua/places/public-places', icon: 'cafe-outline' },
  { id: 'old-lion', name: 'Книгарня-кав’ярня Старого Лева', category: 'Кафе', address: 'вул. Галицька, 17, Львів', description: 'Книги, кава та місце для спокійної зустрічі.', source: 'https://lviv.travel/ua/places/public-places/p/recommendation', icon: 'cafe-outline' },
  { id: 'sense', name: 'Sense Hub Lviv', category: 'Навчання', address: 'пл. Ринок, 26, Львів', description: 'Простір для роботи й зустрічей. Умови доступу слід уточнити.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134', icon: 'laptop-outline' },
  { id: 'urban', name: 'URBAN бібліотека', category: 'Навчання', address: 'вул. Устияновича, 4, Львів', description: 'Бібліотека, навчання, коворкінг та культурні події.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134', icon: 'book-outline' },
  { id: 'molodvizh', name: 'МолоДвіжЦентр. Львів', category: 'Навчання', address: 'вул. Мирослава Скорика, 31, Львів', description: 'Молодіжний простір із зоною для навчання та подій.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134', icon: 'laptop-outline' },
  { id: 'mediatheque', name: 'Львівська Медіатека', category: 'Навчання', address: 'вул. Мулярська, 2А, Львів', description: 'Бібліотечний простір для роботи, читання та заходів.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134', icon: 'book-outline' },
  { id: 'stryiskyi', name: 'Стрийський парк', category: 'Відпочинок', address: 'вул. Стрийська / вул. Паркова, Львів', description: 'Великий міський парк для прогулянок і відпочинку.', source: 'https://www.touristinfo.lviv.ua/en/plan-trip/what_to_see/', icon: 'leaf-outline' },
  { id: 'culture', name: 'Парк культури ім. Б. Хмельницького', category: 'Відпочинок', address: 'вул. Дмитра Вітовського, 51, Львів', description: 'Міський парк для прогулянок та активного дозвілля.', source: 'https://www.openstreetmap.org/search?query=Парк%20культури%20Львів', icon: 'leaf-outline' },
  { id: 'pohulianka', name: 'Парк «Погулянка»', category: 'Відпочинок', address: 'Погулянка, Львів', description: 'Лісопаркова зона для прогулянок і бігу.', source: 'https://www.openstreetmap.org/search?query=Погулянка%20Львів', icon: 'leaf-outline' },
  { id: 'eurosport', name: 'Спортивний комплекс «Євроспорт»', category: 'Спорт', address: 'пл. Євгена Петрушевича, 1, Львів', description: 'Спортивний комплекс із різними напрямами тренувань.', source: 'https://www.openstreetmap.org/search?query=Євроспорт%20Петрушевича%201%20Львів', icon: 'barbell-outline' },
  { id: 'liga', name: 'Фітнес-клуб «Ліга»', category: 'Спорт', address: 'вул. Шафарика, 16А, Львів', description: 'Фітнес-клуб для тренувань. Послуги й абонементи уточнюй у клубі.', source: 'https://www.openstreetmap.org/search?query=Ліга%20Шафарика%2016А%20Львів', icon: 'barbell-outline' },
];
const STORAGE_KEY = '@digital_campus_saved_places_v1';
const CATEGORIES: Array<'Усі' | Category> = ['Усі', 'Кафе', 'Навчання', 'Відпочинок', 'Спорт'];
const buildMapHtml = (places: Place[], dark: boolean) => {
  const data = JSON.stringify(places.map(({ id, name, address, category }) => ({ id, name, address, category }))).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="uk"><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>html,body,#map{height:100%;margin:0}body{background:${dark ? '#101827' : '#F5F7FF'};font-family:-apple-system,sans-serif} .leaflet-popup-content{font-size:14px} .marker{border:3px solid white;border-radius:50%;background:#8265F5;width:16px;height:16px;box-shadow:0 2px 8px #0005} #status{position:absolute;top:12px;left:12px;right:12px;z-index:1000;background:${dark ? '#1D2A40' : 'white'};color:${dark ? 'white' : '#252047'};padding:10px 12px;border-radius:12px;font-size:12px;box-shadow:0 2px 8px #0002;pointer-events:none}</style>
  </head><body><div id="map"></div><div id="status">Завантаження карти та пошук координат…</div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const places = ${data};
    const status = document.getElementById('status');
    function notify(type, payload) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type, ...payload})); }
    if (!window.L) { status.textContent = 'Не вдалося завантажити карту. Перевір інтернет.'; }
    else {
      const map = L.map('map', {zoomControl:true}).setView([49.8397,24.0297], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution:'© OpenStreetMap contributors', maxZoom:19}).addTo(map);
      const group = L.featureGroup().addTo(map);
      const cache = {};
      const icon = L.divIcon({className:'',html:'<div class="marker"></div>',iconSize:[22,22],iconAnchor:[11,11]});
      async function locate(p) {
        const q = p.name + ', ' + p.address + ', Україна';
        const url = 'https://photon.komoot.io/api/?limit=5&q=' + encodeURIComponent(q);
        try {
          const response = await fetch(url);
          if (!response.ok) return false;
          const json = await response.json();
          const matches = (json.features || []).filter(f => {
            const c = f.geometry && f.geometry.coordinates;
            return c && c[0] > 23.7 && c[0] < 24.4 && c[1] > 49.6 && c[1] < 50.1;
          });
          if (!matches.length) return false;
          const f = matches[0];
          const latlng = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
          const marker = L.marker(latlng,{icon}).addTo(group);
          marker.on('click', () => notify('place', {id:p.id}));
          marker.bindTooltip(p.name);
          cache[p.id] = latlng;
          return true;
        } catch(e) { return false; }
      }
      async function load() {
        let found=0;
        for (const p of places) {
          if (await locate(p)) found++;
          status.textContent = 'Позначки: ' + found + ' із ' + places.length + '. Пошук координат…';
          await new Promise(resolve => setTimeout(resolve, 250));
        }
        if (group.getLayers().length) map.fitBounds(group.getBounds().pad(0.12),{maxZoom:14});
        status.textContent = found ? 'Показано ' + found + ' із ' + places.length + ' місць. Натисни позначку для деталей.' : 'Не вдалося визначити координати. Скористайся списком місць.';
        notify('loaded',{found,total:places.length});
      }
      load();
      window.focusPlace = function(id) { if (cache[id]) map.setView(cache[id],16); };
    }
  </script></body></html>`;
};

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FF';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#B9C3D5' : '#686184';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'Усі' | Category>('Усі');
  const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Place | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!active) return;
      if (raw) { const parsed: unknown = JSON.parse(raw); if (Array.isArray(parsed)) setSaved(parsed.filter((x): x is string => typeof x === 'string')); }
    }).catch(() => {}).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);
  const filtered = useMemo(() => PLACES.filter(p => {
    const search = query.trim().toLocaleLowerCase('uk-UA');
    return (category === 'Усі' || p.category === category) && (!onlySaved || saved.includes(p.id)) &&
      (!search || `${p.name} ${p.address} ${p.description} ${p.category}`.toLocaleLowerCase('uk-UA').includes(search));
  }), [query, category, onlySaved, saved]);
  const mapHtml = useMemo(() => buildMapHtml(filtered, dark), [filtered, dark]);
  const toggleSaved = async (id: string) => {
    if (!loaded) return;
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
    setSaved(next);
    try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setSaved(saved); Alert.alert('Помилка', 'Не вдалося зберегти обране.'); }
  };
  const openUrl = async (url: string) => {
    try { await Linking.openURL(url); }
    catch { Alert.alert('Помилка', 'Не вдалося відкрити посилання.'); }
  };
  const openMap = (p: Place) => openUrl(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`);
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 115, paddingHorizontal: 18 }}>
        <View style={styles.headingRow}>
          <View style={{ flex: 1 }}><Text style={[styles.title, { color: fg }]}>Місця Львова 📍</Text><Text style={[styles.subtitle, { color: muted }]}>Реальні локації для студентів</Text></View>
          <Pressable accessibilityLabel="Показати збережені місця" onPress={() => setOnlySaved(v => !v)} style={[styles.favoriteButton, { backgroundColor: onlySaved ? '#8265F5' : surface }]}><Ionicons name={onlySaved ? 'bookmark' : 'bookmark-outline'} size={23} color={onlySaved ? '#FFFFFF' : '#8265F5'} /></Pressable>
        </View>
        <View style={[styles.search, { backgroundColor: surface }]}><Ionicons name="search" size={21} color={muted} /><TextInput placeholder="Знайти місце або адресу" placeholderTextColor={muted} value={query} onChangeText={setQuery} style={{ flex: 1, color: fg, fontSize: 15 }} autoCorrect={false} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 9, paddingBottom: 8 }}>
          {CATEGORIES.map(c => <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, { backgroundColor: category === c ? '#8265F5' : surface }]}><Text style={{ color: category === c ? '#FFFFFF' : fg, fontWeight: '700' }}>{c}</Text></Pressable>)}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 10 }}>
          {(['list', 'map'] as const).map(mode => (
            <Pressable key={mode} onPress={() => setViewMode(mode)} style={{ flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center', backgroundColor: viewMode === mode ? '#8265F5' : surface }}>
              <Text style={{ color: viewMode === mode ? '#FFFFFF' : fg, fontWeight: '800' }}>{mode === 'list' ? '☰  Список' : '📍  Карта'}</Text>
            </Pressable>
          ))}
        </View>
        {viewMode === 'map' && (
          <View style={{ height: 440, borderRadius: 20, overflow: 'hidden', marginBottom: 14, backgroundColor: surface }}>
            <WebView
              originWhitelist={['*']}
              source={{ html: mapHtml, baseUrl: 'https://localhost/' }}
              javaScriptEnabled
              domStorageEnabled
              onMessage={event => {
                try {
                  const msg: { type?: string; id?: string } = JSON.parse(event.nativeEvent.data);
                  if (msg.type === 'place' && msg.id) {
                    const place = filtered.find(p => p.id === msg.id);
                    if (place) setSelected(place);
                  }
                } catch { /* Ignore invalid messages from map */ }
              }}
              onError={() => Alert.alert('Карта недоступна', 'Перевір інтернет або скористайся списком місць.')}
            />
          </View>
        )}
        <View style={styles.countRow}><Text style={{ color: muted, fontSize: 13 }}>{onlySaved ? 'Обрані місця' : 'Перевірені локації'} · {filtered.length}</Text><Pressable onPress={() => openUrl('https://www.openstreetmap.org/#map=13/49.8397/24.0297')} style={styles.mapLink}><Ionicons name="map-outline" size={17} color="#8265F5" /><Text style={{ color: '#8265F5', fontWeight: '700' }}>Карта Львова</Text></Pressable></View>
        {viewMode === 'list' && filtered.length === 0 && <Text style={{ textAlign: 'center', marginTop: 45, color: muted }}>Нічого не знайдено. Спробуй інший запит або категорію.</Text>}
        {viewMode === 'list' && filtered.map(p => <Pressable key={p.id} onPress={() => setSelected(p)} style={[styles.placeCard, { backgroundColor: surface }]}>
          <View style={styles.cardTop}><View style={styles.iconBox}><Ionicons name={p.icon} size={25} color="#8265F5" /></View><View style={{ flex: 1, gap: 4 }}><Text style={[styles.placeName, { color: fg }]}>{p.name}</Text><Text style={{ color: '#8265F5', fontSize: 12, fontWeight: '700' }}>{p.category}</Text></View><Pressable accessibilityLabel={saved.includes(p.id) ? 'Прибрати з обраного' : 'Додати до обраного'} hitSlop={12} onPress={() => void toggleSaved(p.id)}><Ionicons name={saved.includes(p.id) ? 'bookmark' : 'bookmark-outline'} size={23} color="#8265F5" /></Pressable></View>
          <Text style={{ color: muted, fontSize: 13, lineHeight: 19, marginTop: 10 }}>{p.description}</Text>
          <View style={styles.addressRow}><Ionicons name="location-outline" size={15} color={muted} /><Text style={{ color: muted, fontSize: 12, flex: 1 }}>{p.address}</Text></View>
          <Pressable onPress={() => openMap(p)} style={styles.routeButton}><Ionicons name="navigate-outline" size={17} color="#FFFFFF" /><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>На карті / маршрут</Text></Pressable>
        </Pressable>)}
        <Text style={{ textAlign: 'center', color: muted, fontSize: 11, lineHeight: 17, marginTop: 12 }}>Дані про локації можуть змінюватися. Перед відвідуванням перевір графік, ціни та умови доступу. Для вбудованої карти потрібен інтернет. Якщо координати місця не знайдені, відкрий його через кнопку маршруту у списку.</Text>
      </ScrollView>
      <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.overlay}><Pressable style={StyleSheet.absoluteFill} onPress={() => setSelected(null)} /><View style={[styles.sheet, { backgroundColor: surface, paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
          <View style={styles.sheetHeader}><Text style={[styles.sheetTitle, { color: fg, flex: 1 }]}>{selected?.name}</Text><Pressable onPress={() => setSelected(null)}><Ionicons name="close" size={26} color={fg} /></Pressable></View>
          <Text style={{ color: '#8265F5', fontWeight: '700', marginBottom: 10 }}>{selected?.category}</Text>
          <Text style={{ color: muted, lineHeight: 22 }}>{selected?.description}</Text><Text style={{ color: fg, marginTop: 12, marginBottom: 18 }}>📍 {selected?.address}</Text>
          <Pressable style={styles.routeButton} onPress={() => selected && openMap(selected)}><Ionicons name="navigate-outline" size={18} color="#FFFFFF" /><Text style={styles.actionText}>Показати маршрут</Text></Pressable>
          <Pressable style={[styles.sourceButton, { borderColor: dark ? '#48536A' : '#E2DFF0' }]} onPress={() => selected && openUrl(selected.source)}><Ionicons name="open-outline" size={18} color="#8265F5" /><Text style={{ color: '#8265F5', fontWeight: '700' }}>Перевірити джерело</Text></Pressable>
        </View></View>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  title: { fontSize: 26, fontWeight: '900' }, subtitle: { fontSize: 13, marginTop: 5 },
  favoriteButton: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 52, borderRadius: 17, marginBottom: 19 },
  chip: { borderRadius: 22, paddingVertical: 11, paddingHorizontal: 16 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 14 },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  placeCard: { borderRadius: 21, padding: 16, marginBottom: 13 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 50, height: 50, backgroundColor: '#EEE9FF', borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  placeName: { fontSize: 16, fontWeight: '800' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  routeButton: { backgroundColor: '#8265F5', borderRadius: 13, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, marginTop: 15 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000099' },
  sheet: { borderTopLeftRadius: 27, borderTopRightRadius: 27, padding: 22 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sheetTitle: { fontSize: 21, fontWeight: '900' },
  actionText: { color: '#FFFFFF', fontWeight: '800' },
  sourceButton: { borderWidth: 1, borderRadius: 13, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, marginTop: 10 },
});
