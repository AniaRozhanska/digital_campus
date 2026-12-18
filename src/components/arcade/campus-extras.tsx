// Блоки головної: квест, картка, події, «Заклад місяця», студентські бонуси й музеї Львова.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { formatEventTime, loadEvents, type CampusEvent } from '../../lib/events';
import { PERKS, type Perk } from '../../lib/perks';
import { refreshQuest } from '../../lib/quest';
import { PLACES, placeOfMonth, type Category } from '../../lib/places';
import { Blink, Pulse } from './intro';
import { Appear } from './motion';
import { PixelIcon } from './pixel';
import { CATEGORY_STYLE } from './place-style';
import { C } from './theme';
import { Panel, PixelButton, Segments, T } from './ui';

const MONTHS = ['СІЧНЯ', 'ЛЮТОГО', 'БЕРЕЗНЯ', 'КВІТНЯ', 'ТРАВНЯ', 'ЧЕРВНЯ', 'ЛИПНЯ', 'СЕРПНЯ', 'ВЕРЕСНЯ', 'ЖОВТНЯ', 'ЛИСТОПАДА', 'ГРУДНЯ'];

// t — щоб повторне натискання того самого закладу знову відкрило його на мапі.
const openMap = (params: { place?: string; category?: Category }) =>
  router.push({ pathname: '/(tabs)/map', params: { ...params, t: String(Date.now()) } });

async function openUrl(url: string) {
  try { await Linking.openURL(url); } catch { Alert.alert('Помилка', 'Не вдалося відкрити посилання.'); }
}

// Три плитки: кампус-квест (з прогресом), QR-картка й події.
export function CampusActions() {
  const [quest, setQuest] = useState<{ done: number; total: number } | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    refreshQuest()
      .then(steps => {
        const main = steps.filter(s => s.step !== 'graduate');
        if (active) setQuest({ done: main.filter(s => s.done).length, total: main.length });
      })
      .catch(() => { if (active) setQuest(null); });
    return () => { active = false; };
  }, []));

  const finished = quest && quest.total > 0 && quest.done === quest.total;
  return (
    <View style={styles.actions}>
      <Pressable onPress={() => router.push('/quest')} style={[styles.action, styles.questAction]} accessibilityRole="button" accessibilityLabel="Кампус-квест">
        <View style={styles.row}>
          <PixelIcon name="star" color={C.yellow} size={20} />
          <T v="label" color={C.yellow} style={{ flex: 1 }}>КАМПУС-КВЕСТ</T>
          <T v="tiny" color={C.yellow}>{quest ? `${quest.done}/${quest.total}` : '▶'}</T>
        </View>
        {quest && <Segments value={quest.total ? quest.done / quest.total : 0} count={quest.total || 8} height={10} />}
        <T v="small">{finished ? 'Квест пройдено — ти справжній гравець кампусу!' : 'Знайди друзів, відміться на місцях, отримай монети'}</T>
      </Pressable>
      <View style={styles.row}>
        <Pressable onPress={() => router.push('/my-card')} style={[styles.action, { flex: 1, borderColor: C.cyan }]} accessibilityRole="button">
          <PixelIcon name="person" color={C.cyan} size={20} />
          <T v="label" color={C.cyan}>МОЯ КАРТКА</T>
          <T v="small" numberOfLines={2}>QR для друзів</T>
        </Pressable>
        <Pressable onPress={() => router.push('/scan')} style={[styles.action, { flex: 1, borderColor: C.pink }]} accessibilityRole="button">
          <PixelIcon name="camera" color={C.pink} size={20} />
          <T v="label" color={C.pink}>СКАНЕР</T>
          <T v="small" numberOfLines={2}>Додай друга</T>
        </Pressable>
      </View>
    </View>
  );
}

// Найближчі події студентів.
export function UpcomingEvents() {
  const [events, setEvents] = useState<CampusEvent[] | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    loadEvents(3).then(list => { if (active) setEvents(list); }).catch(() => { if (active) setEvents(null); });
    return () => { active = false; };
  }, []));

  return (
    <>
      <View style={styles.sectionHead}>
        <T v="title" style={{ flex: 1 }}>ПОДІЇ</T>
        <Pressable onPress={() => router.push('/events')} hitSlop={10} accessibilityRole="button">
          <T v="tiny" color={C.cyan}>УСІ ▶</T>
        </Pressable>
      </View>
      {events && events.length > 0 ? events.map((e, i) => (
        <Appear key={e.id} index={i}>
          <Panel style={{ marginBottom: 10 }} inner={styles.eventRow} onPress={() => router.push('/events')} accessibilityLabel={`${e.title}, ${formatEventTime(e.starts_at)}`}>
            <View style={styles.eventDate}><T v="tiny" color={C.black} style={{ textAlign: 'center' }}>{formatEventTime(e.starts_at).split(', ')[0].toUpperCase()}</T><T v="bold" color={C.black}>{formatEventTime(e.starts_at).split(', ').pop()}</T></View>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="bold" numberOfLines={1}>{e.title}</T>
              <T v="small" numberOfLines={1}>{e.place_name}</T>
            </View>
            <T v="tiny" color={C.cyan}>{e.members.length} ІДЕ</T>
          </Panel>
        </Appear>
      )) : (
        <Panel color={C.pink} inner={{ gap: 10 }}>
          <T v="body" color={C.muted}>Поки немає подій. Запроси студентів на каву чи навчання!</T>
          <PixelButton small title="СТВОРИТИ ПОДІЮ" icon="plus" variant="pink" onPress={() => router.push('/event-new')} />
        </Panel>
      )}
    </>
  );
}

export function PlaceOfMonth() {
  const place = placeOfMonth();
  const style = CATEGORY_STYLE[place.category];
  return (
    <>
      <View style={styles.sectionHead}>
        <T v="title" style={{ flex: 1 }}>ЗАКЛАД МІСЯЦЯ</T>
        <Blink><T v="tiny" color={C.yellow}>★ {MONTHS[new Date().getMonth()]}</T></Blink>
      </View>
      <Panel color={C.yellow} inner={{ gap: 12 }} onPress={() => openMap({ place: place.id })} accessibilityLabel={`Заклад місяця: ${place.name}. Показати на мапі`}>
        <View style={styles.row}>
          <Pulse scale={1.08} duration={900}>
            <View style={[styles.bigIcon, { borderColor: style.color }]}><PixelIcon name={style.icon} color={style.color} size={30} /></View>
          </Pulse>
          <View style={{ flex: 1, gap: 4 }}>
            <T v="tiny" color={style.color}>{place.category.toUpperCase()}</T>
            <T v="h" color={C.yellow}>{place.name}</T>
            <T v="small" numberOfLines={1}>{place.address.replace(/, Львів$/, '')}</T>
          </View>
        </View>
        <T v="body" color={C.muted}>{place.description}</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PixelButton small title="НА МАПІ" icon="pin" style={{ flex: 1 }} onPress={() => openMap({ place: place.id })} />
          <PixelButton small title="+ ДРУГ" icon="students" variant="outline" color={C.pink} style={{ flex: 1 }} onPress={() => router.push('/(tabs)/students')} accessibilityLabel="Знайти, з ким піти" />
        </View>
      </Panel>
    </>
  );
}

function PerkCard({ perk, index }: { perk: Perk; index: number }) {
  const color = C[perk.color];
  const go = () => (perk.mapCategory ? openMap({ category: perk.mapCategory }) : perk.url ? void openUrl(perk.url) : undefined);
  return (
    <Appear index={index}>
      <Pressable onPress={go} style={[styles.perk, { borderColor: color }]} accessibilityRole="button" accessibilityLabel={`${perk.title}. ${perk.text}`}>
        <View style={styles.perkHead}>
          <View style={[styles.perkIcon, { backgroundColor: color }]}><PixelIcon name={perk.icon} color={C.black} size={18} /></View>
          <T v="tiny" color={color}>{perk.tag}</T>
        </View>
        <T v="bold" style={{ marginTop: 10 }}>{perk.title}</T>
        <T v="small" style={{ marginTop: 4, flex: 1 }} numberOfLines={4}>{perk.text}</T>
        <T v="tiny" color={color} style={{ marginTop: 10 }}>{perk.mapCategory ? 'ПОКАЗАТИ НА МАПІ ▶' : 'ДЕТАЛІ ↗'}</T>
      </Pressable>
    </Appear>
  );
}

export function PerksRow() {
  return (
    <>
      <View style={styles.sectionHead}>
        <T v="title" style={{ flex: 1 }}>БОНУСИ</T>
        <T v="tiny">ДЛЯ СТУДЕНТІВ</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {PERKS.map((p, i) => <PerkCard key={p.id} perk={p} index={i} />)}
      </ScrollView>
      <T v="small" style={{ marginTop: 8, fontSize: 11 }}>Умови знижок змінюються — перевір їх перед покупкою.</T>
    </>
  );
}

export function MuseumsRow() {
  const museums = PLACES.filter(p => p.category === 'Культура');
  const style = CATEGORY_STYLE['Культура'];
  return (
    <>
      <View style={styles.sectionHead}>
        <T v="title" style={{ flex: 1 }}>МУЗЕЇ</T>
        <Pressable onPress={() => openMap({ category: 'Культура' })} hitSlop={10} accessibilityRole="button">
          <T v="tiny" color={style.color}>УСІ НА МАПІ ▶</T>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {museums.map((m, i) => (
          <Appear key={m.id} index={i}>
            <Pressable onPress={() => openMap({ place: m.id })} style={[styles.museum, { borderColor: style.color }]} accessibilityRole="button" accessibilityLabel={`${m.name}. Показати на мапі`}>
              <PixelIcon name={style.icon} color={style.color} size={22} />
              <T v="bold" numberOfLines={3} style={{ marginTop: 10, fontSize: 13, lineHeight: 18 }}>{m.name}</T>
              <T v="small" numberOfLines={1} style={{ marginTop: 6 }}>{m.address.replace(/, Львів$/, '')}</T>
            </Pressable>
          </Appear>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 12, marginTop: 24 },
  action: { borderWidth: 3, borderRadius: 6, backgroundColor: C.panel, padding: 14, gap: 8 },
  questAction: { borderColor: C.yellow },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventDate: { width: 74, backgroundColor: C.yellow, paddingVertical: 6, alignItems: 'center', gap: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 28, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bigIcon: { width: 64, height: 64, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelDeep },
  scroll: { marginHorizontal: -18 },
  scrollContent: { paddingHorizontal: 18, gap: 12 },
  perk: { width: 210, minHeight: 190, borderWidth: 3, borderRadius: 6, backgroundColor: C.panel, padding: 14 },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  museum: { width: 170, minHeight: 150, borderWidth: 3, borderRadius: 6, backgroundColor: C.panel, padding: 14 },
});
