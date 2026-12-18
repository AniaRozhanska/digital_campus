import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear } from '../components/arcade/motion';
import { PixelIcon } from '../components/arcade/pixel';
import { CATEGORY_STYLE } from '../components/arcade/place-style';
import { C } from '../components/arcade/theme';
import { Empty, Panel, PixelButton, ScreenHeader, T } from '../components/arcade/ui';
import { deleteEvent, formatEventTime, joinEvent, leaveEvent, loadEvents, type CampusEvent } from '../lib/events';
import { friendlyError, getMyId } from '../lib/friends';
import { placeById } from '../lib/places';

// Події й зустрічі: «Кава в Копальні о 18:00» — хто йде?
export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [me, setMe] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [myId, list] = await Promise.all([getMyId(), loadEvents()]);
      setMe(myId); setEvents(list); setError('');
    } catch (e) { setError(friendlyError(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = async (e: CampusEvent) => {
    setBusyId(e.id);
    try {
      if (e.members.includes(me)) await leaveEvent(e.id); else await joinEvent(e.id);
      await load();
    } catch (err) { Alert.alert('Помилка', friendlyError(err)); }
    finally { setBusyId(null); }
  };

  const remove = (e: CampusEvent) => Alert.alert('Скасувати подію?', 'Подія зникне для всіх учасників.', [
    { text: 'Ні', style: 'cancel' },
    {
      text: 'Скасувати подію', style: 'destructive', onPress: async () => {
        try { await deleteEvent(e.id); setEvents(l => l.filter(x => x.id !== e.id)); }
        catch (err) { Alert.alert('Помилка', friendlyError(err)); }
      },
    },
  ]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.yellow} onRefresh={() => { setRefreshing(true); void load(); }} />}
    >
      <ScreenHeader back title="ПОДІЇ" subtitle="Зустрічі студентів у Львові" />
      <PixelButton title="СТВОРИТИ ПОДІЮ" icon="plus" onPress={() => router.push('/event-new')} />
      {loading ? <ActivityIndicator color={C.yellow} size="large" style={{ marginTop: 40 }} />
        : error ? <Empty icon="close" title="ПОМИЛКА" text={error} />
          : events.length === 0 ? <Empty icon="star" title="ПОКИ ТИХО" text="Стань першим — запроси студентів на каву, прогулянку чи навчання." />
            : events.map((e, i) => {
              const place = placeById(e.place_id);
              const style = CATEGORY_STYLE[place?.category ?? 'Інше'];
              const joined = e.members.includes(me);
              const mine = e.creator_id === me;
              return (
                <Appear key={e.id} index={i}>
                  <Panel color={joined ? C.green : C.blue} style={{ marginTop: 14 }} inner={{ gap: 10 }}>
                    <View style={styles.row}>
                      <PixelIcon name={style.icon} color={style.color} size={18} />
                      <T v="tiny" color={C.yellow} style={{ flex: 1 }}>{formatEventTime(e.starts_at).toUpperCase()}</T>
                      <T v="tiny" color={C.cyan}>{e.members.length} ІДЕ</T>
                    </View>
                    <T v="h">{e.title}</T>
                    {!!e.description && <T v="small" color={C.text}>{e.description}</T>}
                    <View style={styles.row}>
                      <PixelIcon name="pin" color={C.pink} size={14} />
                      <T v="small" style={{ flex: 1 }} numberOfLines={2}>{e.place_name}{e.place_address ? ` · ${e.place_address.replace(/, Львів$/, '')}` : ''}</T>
                    </View>
                    <T v="small">Організатор: {mine ? 'ти' : e.creatorName}</T>
                    <View style={styles.row}>
                      {mine
                        ? <PixelButton small title="СКАСУВАТИ" icon="trash" variant="outline" color={C.red} style={{ flex: 1 }} onPress={() => remove(e)} />
                        : <PixelButton small title={joined ? 'Я ЙДУ ✓' : 'ПІДУ'} variant={joined ? 'cyan' : 'primary'} style={{ flex: 1 }} loading={busyId === e.id} onPress={() => void toggle(e)} />}
                      {place && (
                        <PixelButton small title="МАПА" icon="pin" variant="outline" style={{ flex: 1 }}
                          onPress={() => router.push({ pathname: '/(tabs)/map', params: { place: place.id, t: String(Date.now()) } })} />
                      )}
                    </View>
                  </Panel>
                </Appear>
              );
            })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
