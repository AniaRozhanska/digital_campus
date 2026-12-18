import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon, type IconName } from '../../components/arcade/pixel';
import { ReportSheet, type ReportTarget } from '../../components/arcade/report-sheet';
import { ACCENTS, C } from '../../components/arcade/theme';
import { Avatar, Empty, Panel, PixelButton, ScreenHeader, T } from '../../components/arcade/ui';
import {
  deleteRequest, friendlyError, getRelation, respondToRequest, sendFriendRequest, type Relation,
} from '../../lib/friends';
import { cleanInterest } from '../../lib/interests';
import { blockStateFor, blockUser, loadBlocksSafe, unblockUser, type BlockState } from '../../lib/safety';
import { supabase } from '../../lib/supabase';

type StudentProfile = {
  id: string; name: string; university: string; specialty: string; course: string;
  bio: string; interests: string[]; avatar_url: string | null;
};

const INTEREST_ICONS: Record<string, IconName> = {
  it: 'coin', музика: 'star', кава: 'cup', спорт: 'sport', книги: 'book', фото: 'camera', ігри: 'play',
};

// 05 ПРОФІЛЬ СТУДЕНТА: картка гравця, інтереси, «Додати в друзі» і «Написати».
export default function StudentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [relation, setRelation] = useState<Relation | null>(null);
  const [busy, setBusy] = useState(false);
  const [blockState, setBlockState] = useState<BlockState>('none');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        if (!id || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Неправильний ID студента');
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Спочатку увійди в акаунт');
        if (user.id === id) throw new Error('Це твій власний профіль');
        const { data, error } = await supabase.from('profiles')
          .select('id, name, university, specialty, course, bio, interests, avatar_url')
          .eq('id', id).maybeSingle();
        if (error) throw error;
        if (!active) return;
        setStudent(data && data.name?.trim() ? {
          id: data.id, name: data.name.trim(), university: data.university ?? '',
          specialty: data.specialty ?? '', course: data.course ? String(data.course) : '', bio: data.bio ?? '',
          interests: Array.isArray(data.interests) ? data.interests : [], avatar_url: data.avatar_url ?? null,
        } : null);
        if (data) {
          const [rel, blocks] = await Promise.all([getRelation(id).catch(() => null), loadBlocksSafe()]);
          if (active) { setRelation(rel); setBlockState(blockStateFor(blocks, id)); }
        }
        if (active) setLoadError('');
      } catch (error) {
        if (active) { setLoadError(friendlyError(error)); setStudent(null); }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [id]));

  const friendAction = async (action: () => Promise<Relation | void>) => {
    if (!id || busy) return;
    setBusy(true);
    try {
      const result = await action();
      setRelation(result ?? await getRelation(id));
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
      setRelation(await getRelation(id).catch(() => relation));
    } finally {
      setBusy(false);
    }
  };

  const onFriendPress = () => {
    if (!id || !relation) return;
    if (relation.state === 'none') {
      void friendAction(() => sendFriendRequest(id));
    } else if (relation.state === 'sent') {
      const request = relation.request;
      Alert.alert('Запит надіслано', 'Скасувати запит у друзі?', [
        { text: 'Ні', style: 'cancel' },
        { text: 'Скасувати запит', style: 'destructive', onPress: () => void friendAction(() => deleteRequest(request.id)) },
      ]);
    } else if (relation.state === 'friends') {
      const request = relation.request;
      Alert.alert('Видалити з друзів?', 'Потім можна буде надіслати новий запит.', [
        { text: 'Скасувати', style: 'cancel' },
        { text: 'Видалити', style: 'destructive', onPress: () => void friendAction(() => deleteRequest(request.id)) },
      ]);
    }
  };

  const openChat = () => { if (id) router.push({ pathname: '/chat/[id]', params: { id } }); };

  const doBlock = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await blockUser(id);
      setBlockState('blocked-by-me');
      setRelation(await getRelation(id).catch(() => relation));
    } catch (error) {
      Alert.alert('Не вдалося заблокувати', friendlyError(error));
    } finally {
      setBusy(false);
    }
  };

  const onBlockPress = () => {
    if (!id || !student) return;
    if (blockState === 'blocked-by-me') {
      Alert.alert(`Розблокувати ${student.name}?`, 'Ви знову зможете писати одне одному й додаватися в друзі.', [
        { text: 'Скасувати', style: 'cancel' },
        {
          text: 'Розблокувати', onPress: async () => {
            setBusy(true);
            try { await unblockUser(id); setBlockState('none'); }
            catch (error) { Alert.alert('Помилка', friendlyError(error)); }
            finally { setBusy(false); }
          },
        },
      ]);
      return;
    }
    Alert.alert(`Заблокувати ${student.name}?`, 'Ви не зможете писати одне одному, а дружба й запити в друзі видаляться. Людина не отримає сповіщення.', [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Заблокувати', style: 'destructive', onPress: () => void doBlock() },
    ]);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={C.yellow} size="large" /><T v="label">ЗАВАНТАЖЕННЯ…</T></View>;
  }

  if (!student) {
    return (
      <View style={[styles.center, { paddingHorizontal: 24 }]}>
        <Empty icon="close" title="ГРАВЦЯ НЕ ЗНАЙДЕНО" text={loadError || 'Можливо, профіль видалено.'}>
          <PixelButton title="НАЗАД" icon="back" variant="outline" onPress={() => router.back()} />
        </Empty>
      </View>
    );
  }

  const state = relation?.state ?? 'none';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 30 }]}>
      <ScreenHeader back title="ГРАВЕЦЬ" />

      <Panel color={C.yellow} inner={{ alignItems: 'center', paddingVertical: 24, gap: 10 }}>
        <Avatar name={student.name} url={student.avatar_url} color={C.yellow} size={104} />
        <T v="h" style={{ textAlign: 'center', marginTop: 10 }}>{student.name.toUpperCase()}</T>
        <T v="bold" style={{ textAlign: 'center' }}>{[student.specialty, student.course && `${student.course} курс`].filter(Boolean).join(' · ') || 'Студент'}</T>
        {!!student.university && <T v="small" style={{ textAlign: 'center' }}>{student.university}</T>}
      </Panel>

      {!!student.bio && (
        <>
          <T v="label" style={styles.section}>ПРО СЕБЕ</T>
          <T v="body" color={C.muted}>{student.bio}</T>
        </>
      )}

      {student.interests.length > 0 && (
        <>
          <T v="label" style={styles.section}>ІНТЕРЕСИ</T>
          <View style={styles.interests}>
            {student.interests.map((interest, i) => {
              const label = cleanInterest(interest);
              const color = ACCENTS[i % ACCENTS.length];
              return (
                <View key={interest} style={[styles.interest, { borderColor: color }]}>
                  <PixelIcon name={INTEREST_ICONS[label.toLocaleLowerCase('uk')] ?? 'star'} color={color} size={12} />
                  <T v="bold" color={color} style={{ fontSize: 13 }}>{label}</T>
                </View>
              );
            })}
          </View>
        </>
      )}

      <View style={{ gap: 14, marginTop: 28 }}>
        {blockState !== 'none' ? (
          <Panel color={C.red} inner={{ gap: 8, alignItems: 'center' }}>
            <PixelIcon name="block" color={C.red} size={24} />
            <T v="bold" style={{ textAlign: 'center' }}>
              {blockState === 'blocked-by-me' ? 'Ти заблокувала цього студента' : 'Спілкування з цим студентом недоступне'}
            </T>
          </Panel>
        ) : state === 'incoming' && relation?.state === 'incoming' ? (
          <Panel color={C.pink} inner={{ gap: 12 }}>
            <T v="bold" style={{ textAlign: 'center' }}>{student.name} хоче додати тебе в друзі</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PixelButton small title="ПРИЙНЯТИ" icon="check" variant="cyan" style={{ flex: 1 }} loading={busy}
                onPress={() => { const r = relation.request; void friendAction(() => respondToRequest(r.id, 'accepted')); }} />
              <PixelButton small title="ВІДХИЛИТИ" icon="close" variant="danger" style={{ flex: 1 }} disabled={busy}
                onPress={() => { const r = relation.request; void friendAction(() => respondToRequest(r.id, 'rejected')); }} />
            </View>
          </Panel>
        ) : (
          <PixelButton
            title={state === 'sent' ? 'ЗАПИТ НАДІСЛАНО' : state === 'friends' ? 'У ДРУЗЯХ' : 'ДОДАТИ В ДРУЗІ'}
            icon={state === 'friends' ? 'check' : state === 'sent' ? 'play' : 'plus'}
            variant={state === 'none' ? 'primary' : state === 'friends' ? 'cyan' : 'pink'}
            onPress={onFriendPress}
            loading={busy}
            disabled={!relation}
          />
        )}
        {blockState === 'none' && <PixelButton title="НАПИСАТИ" icon="chat" variant="outline" onPress={openChat} />}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <PixelButton small title="СКАРГА" icon="flag" variant="outline" color={C.orange} style={{ flex: 1 }}
            onPress={() => setReportTarget({ userId: student.id, name: student.name })} />
          {blockState !== 'blocked-me' && (
            <PixelButton small title={blockState === 'blocked-by-me' ? 'РОЗБЛОКУВАТИ' : 'ЗАБЛОКУВАТИ'} icon="block" variant="outline" color={C.red}
              style={{ flex: 1 }} disabled={busy} onPress={onBlockPress} />
          )}
        </View>
      </View>
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onBlock={blockState === 'none' ? () => void doBlock() : undefined} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14 },
  page: { paddingHorizontal: 18 },
  section: { marginTop: 24, marginBottom: 10 },
  interests: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  interest: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 3, paddingHorizontal: 10, minHeight: 36 },
});
