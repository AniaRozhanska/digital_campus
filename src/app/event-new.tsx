import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../components/arcade/theme';
import { Chip, Panel, PixelButton, PixelInput, ScreenHeader, T } from '../components/arcade/ui';
import { createEvent } from '../lib/events';
import { friendlyError } from '../lib/friends';
import { matchScore } from '../lib/place-search';
import { PLACES, placeById, type Place } from '../lib/places';

const DAY_OPTIONS = [
  { label: 'Сьогодні', offset: 0 },
  { label: 'Завтра', offset: 1 },
  { label: 'Післязавтра', offset: 2 },
];

function parseTime(value: string): { h: number; m: number } | null {
  const m = value.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]); const min = Number(m[2]);
  return h < 24 && min < 60 ? { h, m: min } : null;
}

// Створення події: назва, місце з нашого списку, день і час.
export default function NewEventScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ place?: string }>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [place, setPlace] = useState<Place | null>(placeById(params.place));
  const [placeQuery, setPlaceQuery] = useState('');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('18:00');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; place?: string; time?: string }>({});

  const suggestions = useMemo(() => {
    const q = placeQuery.trim();
    const list = q
      ? PLACES.map(p => ({ p, s: matchScore(q, p.name, p.aliases ?? '', p.address, p.category) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.p)
      : PLACES.filter(p => p.category === 'Кафе' || p.category === 'Навчання');
    return list.slice(0, 6);
  }, [placeQuery]);

  async function submit() {
    const next: typeof errors = {};
    if (title.trim().length < 3) next.title = 'Мінімум 3 символи';
    if (!place) next.place = 'Обери місце';
    const t = parseTime(time);
    let startsAt: Date | null = null;
    if (!t) next.time = 'Формат 18:30';
    else {
      startsAt = new Date();
      startsAt.setDate(startsAt.getDate() + DAY_OPTIONS[day].offset);
      startsAt.setHours(t.h, t.m, 0, 0);
      if (startsAt.getTime() < Date.now() - 5 * 60 * 1000) next.time = 'Цей час уже минув';
    }
    setErrors(next);
    if (Object.keys(next).length || !place || !startsAt) return;
    setBusy(true);
    try {
      await createEvent({ title, description, placeId: place.id, placeName: place.name, placeAddress: place.address, startsAt });
      router.back();
    } catch (e) {
      Alert.alert('Не вдалося створити подію', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader back title="НОВА ПОДІЯ" subtitle="Запроси студентів на зустріч" />
        <Panel inner={{ gap: 18, padding: 18 }}>
          <PixelInput label="НАЗВА" placeholder="Кава й підготовка до сесії" value={title} maxLength={80}
            onChangeText={v => { setTitle(v); setErrors(p => ({ ...p, title: undefined })); }} error={errors.title} />
          <PixelInput label="ОПИС (НЕОБОВ’ЯЗКОВО)" placeholder="Що робимо, кого чекаємо" value={description} maxLength={500} multiline
            onChangeText={setDescription} />

          <View style={{ gap: 10 }}>
            <T v="label">МІСЦЕ</T>
            {place ? (
              <View style={styles.selected}>
                <T v="bold" color={C.yellow} style={{ flex: 1 }}>{place.name}</T>
                <PixelButton small title="ЗМІНИТИ" variant="outline" onPress={() => setPlace(null)} />
              </View>
            ) : (
              <>
                <PixelInput icon="search" placeholder="Кафе, бібліотека, «копальня»…" value={placeQuery} onChangeText={setPlaceQuery} error={errors.place} />
                <View style={styles.chips}>
                  {suggestions.map(p => <Chip key={p.id} label={p.name} onPress={() => { setPlace(p); setErrors(e => ({ ...e, place: undefined })); }} />)}
                </View>
              </>
            )}
          </View>

          <View style={{ gap: 10 }}>
            <T v="label">КОЛИ</T>
            <View style={styles.chips}>
              {DAY_OPTIONS.map((d, i) => <Chip key={d.label} label={d.label} active={day === i} onPress={() => setDay(i)} color={C.cyan} />)}
            </View>
            <PixelInput label="ЧАС" placeholder="18:00" value={time} keyboardType="numbers-and-punctuation" maxLength={5}
              onChangeText={v => { setTime(v); setErrors(p => ({ ...p, time: undefined })); }} error={errors.time} />
          </View>

          <PixelButton title="ОПУБЛІКУВАТИ" icon="check" loading={busy} onPress={() => void submit()} />
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selected: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 3, borderColor: C.yellow, padding: 12, backgroundColor: C.panelDeep },
});
