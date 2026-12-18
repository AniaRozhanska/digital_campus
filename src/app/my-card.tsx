import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedMascot } from '../components/arcade/motion';
import { QrCode, studentQrValue } from '../components/arcade/qr-code';
import { C, F } from '../components/arcade/theme';
import { Panel, PixelButton, ScreenHeader, T } from '../components/arcade/ui';
import { checkIn, levelInfo, type MascotId } from '../lib/game';
import { supabase } from '../lib/supabase';

type Card = { id: string; name: string; university: string; specialty: string; mascot: MascotId; level: number };
const CACHE_KEY = '@digital_campus_my_card_v1';

// QR-картка гравця: друг сканує її — і одразу відкривається твій профіль із кнопкою «Додати в друзі».
// Картка зберігається на телефоні, тож відкривається й без інтернету.
export default function MyCardScreen() {
  const insets = useSafeAreaInsets();
  const [card, setCard] = useState<Card | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const cached = await AsyncStorage.getItem(CACHE_KEY).catch(() => null);
      if (cached && active) setCard(JSON.parse(cached) as Card);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('no user');
        const [{ data: profile }, stats] = await Promise.all([
          supabase.from('profiles').select('name, university, specialty').eq('id', user.id).maybeSingle(),
          checkIn().catch(() => null),
        ]);
        const fresh: Card = {
          id: user.id,
          name: profile?.name?.trim() || 'Студент',
          university: profile?.university ?? '',
          specialty: profile?.specialty ?? '',
          mascot: stats?.mascot ?? 'byte',
          level: stats ? levelInfo(stats.xp).level : 1,
        };
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh)).catch(() => {});
        if (active) { setCard(fresh); setOffline(false); }
      } catch {
        if (active) setOffline(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []));

  const share = () => {
    if (!card) return;
    void Share.share({ message: `Додавай мене в друзі в Digital Campus: ${studentQrValue(card.id)}` });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}>
      <ScreenHeader back title="МОЯ КАРТКА" subtitle="Покажи QR другу — і ви в одне торкання друзі" />
      {!card ? (
        loading ? <ActivityIndicator color={C.yellow} size="large" style={{ marginTop: 40 }} />
          : <T v="body" style={{ textAlign: 'center', marginTop: 40 }}>Щоб створити картку, увійди в акаунт з інтернетом.</T>
      ) : (
        <>
          <Panel color={C.yellow} inner={styles.card}>
            <View style={styles.head}>
              <AnimatedMascot mascot={card.mascot} size={64} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="tiny" color={C.cyan}>ГРАВЕЦЬ · РІВ. {card.level}</T>
                <T v="h" color={C.yellow} numberOfLines={2}>{card.name}</T>
                {!!card.university && <T v="small" numberOfLines={2}>{card.university}</T>}
                {!!card.specialty && <T v="small" numberOfLines={1}>{card.specialty}</T>}
              </View>
            </View>
            <View style={styles.qrFrame}>
              <QrCode value={studentQrValue(card.id)} size={230} />
            </View>
            <T v="label" style={{ textAlign: 'center', fontFamily: F.pixel, fontSize: 10, lineHeight: 16 }} color={C.yellow}>DIGITAL CAMPUS</T>
            {offline && <T v="small" color={C.orange} style={{ textAlign: 'center' }}>Офлайн: показуємо збережену картку</T>}
          </Panel>
          <PixelButton title="СКАНУВАТИ ДРУГА" icon="camera" style={{ marginTop: 20 }} onPress={() => router.push('/scan')} />
          <PixelButton title="ПОДІЛИТИСЯ" icon="link" variant="outline" style={{ marginTop: 12 }} onPress={share} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 22 },
  card: { gap: 18, padding: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qrFrame: { alignSelf: 'center', borderWidth: 4, borderColor: C.yellow },
});
