import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accentFor, C } from '../components/arcade/theme';
import { Avatar, Empty, Panel, PixelButton, ScreenHeader, T } from '../components/arcade/ui';
import { friendlyError } from '../lib/friends';
import { loadBlockedStudents, unblockUser, type BlockedStudent } from '../lib/safety';

// Список заблокованих студентів із кнопкою «Розблокувати».
export default function BlockedScreen() {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<BlockedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadBlockedStudents()
      .then(data => { if (active) { setList(data); setError(''); } })
      .catch(e => { if (active) setError(friendlyError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []));

  const unblock = (s: BlockedStudent) => Alert.alert(`Розблокувати ${s.name}?`, 'Ви знову зможете писати одне одному й додаватися в друзі.', [
    { text: 'Скасувати', style: 'cancel' },
    {
      text: 'Розблокувати', onPress: async () => {
        setBusyId(s.id);
        try { await unblockUser(s.id); setList(l => l.filter(x => x.id !== s.id)); }
        catch (e) { Alert.alert('Помилка', friendlyError(e)); }
        finally { setBusyId(null); }
      },
    },
  ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <ScreenHeader back title="ЗАБЛОКОВАНІ" subtitle="Вони не можуть писати тобі й не бачать тебе в пошуку" />
      {loading ? <ActivityIndicator color={C.yellow} size="large" style={{ marginTop: 40 }} />
        : error ? <Empty icon="close" title="ПОМИЛКА" text={error} />
          : list.length === 0 ? <Empty icon="shield" title="НІКОГО НЕМАЄ" text="Заблокувати студента можна в його профілі або в чаті." />
            : list.map(s => (
              <Panel key={s.id} style={{ marginBottom: 12 }} inner={styles.row}>
                <Avatar name={s.name} url={s.avatar_url} color={accentFor(s.id)} size={44} />
                <View style={{ flex: 1 }}>
                  <T v="bold" numberOfLines={1}>{s.name}</T>
                  {!!s.university && <T v="small" numberOfLines={1}>{s.university}</T>}
                </View>
                <PixelButton small title="РОЗБЛОКУВАТИ" variant="outline" loading={busyId === s.id} onPress={() => unblock(s)} />
              </Panel>
            ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
