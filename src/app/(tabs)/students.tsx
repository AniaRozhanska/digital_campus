import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../../components/arcade/pixel';
import { accentFor, C, F } from '../../components/arcade/theme';
import { Avatar, Chip, Empty, IconButton, Panel, PixelButton, PixelInput, T, Tag } from '../../components/arcade/ui';
import { loadFriendLists } from '../../lib/friends';
import { cleanInterest, normInterest } from '../../lib/interests';
import { matchScore } from '../../lib/place-search';
import { isHidden, loadBlocksSafe, NO_BLOCKS } from '../../lib/safety';
import { universityInfo, universitySearchText } from '../../lib/universities';
import { supabase } from '../../lib/supabase';

type StudentProfile = {
  id: string; name: string; university: string; specialty: string; course: string;
  interests: string[]; avatar_url: string | null;
};

const norm = normInterest;

const FILTERS = ['Усі', 'IT', 'Музика', 'Кава', 'Спорт', 'Ігри', 'Кіно', 'Книги', 'Мистецтво', 'Подорожі', 'Фото'];

const courseText = (course: string) => (course ? `${course} курс` : '');

// Студентів може бути скільки завгодно: вантажимо частинами, а пошук іде по всій базі.
const PAGE = 50;
const FIELDS = 'id, name, university, specialty, course, interests, avatar_url';
type Row = { id: string; name: string | null; university: string | null; specialty: string | null; course: string | number | null; interests: unknown; avatar_url: string | null };
type Blocks = Awaited<ReturnType<typeof loadBlocksSafe>>;

function toStudents(rows: Row[] | null, blocks: Blocks): StudentProfile[] {
  return (rows ?? [])
    .filter(item => typeof item.name === 'string' && item.name.trim().length > 0 && !isHidden(blocks, item.id))
    .map(item => ({
      id: item.id, name: (item.name ?? '').trim(), university: item.university ?? '',
      specialty: item.specialty ?? '', course: item.course ? String(item.course) : '',
      interests: Array.isArray(item.interests) ? item.interests : [], avatar_url: item.avatar_url ?? null,
    }));
}

const mergeById = (a: StudentProfile[], b: StudentProfile[]) => {
  const seen = new Set(a.map(x => x.id));
  return [...a, ...b.filter(x => !seen.has(x.id))];
};

type Scope = 'all' | 'mine' | 'other';
const SCOPES: { id: Scope; label: string }[] = [
  { id: 'all', label: 'Усі заклади' },
  { id: 'other', label: 'Інші заклади' },
  { id: 'mine', label: 'Мій заклад' },
];
const uniKey = (raw: string) => universityInfo(raw)?.key ?? '';

// 04 СТУДЕНТИ: пошук (за частиною слова), фільтр за закладом та інтересами, рекомендації.
export default function StudentsScreen() {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Усі');
  const [myInterests, setMyInterests] = useState<string[]>([]);
  const [myUniversity, setMyUniversity] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [uniFilter, setUniFilter] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [incoming, setIncoming] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [me, setMe] = useState('');
  const [blocks, setBlocks] = useState<Blocks>(NO_BLOCKS);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [remote, setRemote] = useState<StudentProfile[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Увійди в акаунт, щоб шукати студентів.');
        const [own, list, friends, blocks] = await Promise.all([
          supabase.from('profiles').select('interests, university').eq('id', user.id).maybeSingle(),
          supabase.from('profiles').select(FIELDS)
            .neq('id', user.id).order('created_at', { ascending: false }).range(0, PAGE - 1),
          loadFriendLists().catch(() => null),
          loadBlocksSafe(),
        ]);
        if (own.error) throw own.error;
        if (list.error) throw list.error;
        if (!active) return;
        setMyInterests(Array.isArray(own.data?.interests) ? own.data.interests : []);
        setMyUniversity(own.data?.university ?? '');
        setIncoming(friends?.incoming.length ?? 0);
        setMe(user.id);
        setBlocks(blocks);
        setHasMore((list.data?.length ?? 0) === PAGE);
        setStudents(toStudents(list.data as Row[] | null, blocks));
        setLoadError('');
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Не вдалося завантажити студентів');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  // Наступна частина списку.
  const loadMore = async () => {
    if (!me || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const from = students.length;
      const { data, error } = await supabase.from('profiles').select(FIELDS)
        .neq('id', me).order('created_at', { ascending: false }).range(from, from + PAGE - 1);
      if (error) throw error;
      setHasMore((data?.length ?? 0) === PAGE);
      setStudents(cur => mergeById(cur, toStudents(data as Row[] | null, blocks)));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Не вдалося завантажити студентів');
    } finally {
      setLoadingMore(false);
    }
  };

  // Пошук по всій базі (а не лише по завантажених): ім'я, заклад, спеціальність.
  const query = search.trim().replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim();
  useEffect(() => {
    if (!me || query.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearchingRemote(true);
      const word = query.split(' ').sort((a, b) => b.length - a.length)[0];
      void supabase.from('profiles').select(FIELDS).neq('id', me)
        .or(`name.ilike.%${word}%,university.ilike.%${word}%,specialty.ilike.%${word}%`)
        .limit(PAGE)
        .then(({ data }) => { if (active) setRemote(toStudents(data as Row[] | null, blocks)); }, () => {})
        .then(() => { if (active) setSearchingRemote(false); });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [query, me, blocks]);

  const pool = useMemo(() => (query.length >= 2 ? mergeById(students, remote) : students), [students, remote, query]);

  const mine = useMemo(() => new Set(myInterests.map(norm)), [myInterests]);
  const shared = useCallback((s: StudentProfile) => s.interests.filter(i => mine.has(norm(i))).length, [mine]);

  const myKey = uniKey(myUniversity);

  // Заклади, з яких є студенти: для рядка фільтрів (найпопулярніші першими).
  const universities = useMemo(() => {
    const counts = new Map<string, { short: string; count: number }>();
    for (const s of pool) {
      const info = universityInfo(s.university);
      if (!info) continue;
      const cur = counts.get(info.key);
      counts.set(info.key, { short: info.short, count: (cur?.count ?? 0) + 1 });
    }
    return [...counts.entries()]
      .filter(([key]) => scope !== 'other' || key !== myKey)
      .filter(([key]) => scope !== 'mine' || key === myKey)
      .sort((a, b) => b[1].count - a[1].count)
      .map(([key, v]) => ({ key, ...v }));
  }, [pool, scope, myKey]);

  const filtered = useMemo(() => pool
    .filter(s => {
      const key = uniKey(s.university);
      if (scope === 'mine' && (!myKey || key !== myKey)) return false;
      if (scope === 'other' && myKey && key === myKey) return false;
      if (uniFilter && key !== uniFilter) return false;
      return filter === 'Усі' || s.interests.some(i => norm(i) === norm(filter));
    })
    .map(s => ({ s, score: matchScore(search, s.name, universitySearchText(s.university), s.specialty, courseText(s.course), s.interests.map(cleanInterest).join(' ')) }))
    .filter(x => x.score > 0)
    .sort((a, b) => (search.trim() ? b.score - a.score : 0) || shared(b.s) - shared(a.s))
    .map(x => x.s), [pool, search, filter, shared, scope, uniFilter, myKey]);

  const changeScope = (next: Scope) => { setScope(next); setUniFilter(null); };

  const recommended = filtered.filter(s => shared(s) > 0).slice(0, 3);
  const open = (id: string) => router.push({ pathname: '/student/[id]', params: { id } });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 18 }]} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <T v="title" style={{ flex: 1 }}>СТУДЕНТИ</T>
        <View>
          <IconButton icon="students" label={`Друзі та запити${incoming ? `: ${incoming} нових` : ''}`} onPress={() => router.push('/friends')} />
          {incoming > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{incoming}</Text></View>}
        </View>
      </View>

      <PixelInput icon="search" placeholder="Ім’я, заклад («політех», «ЛНУ»), інтерес" value={search} onChangeText={setSearch} autoCorrect={false} />

      {/* Навчальний заклад */}
      <View style={styles.scopes}>
        {SCOPES.map(sc => {
          const active = scope === sc.id;
          const disabled = sc.id !== 'all' && !myKey;
          return (
            <Pressable
              key={sc.id}
              onPress={() => changeScope(sc.id)}
              disabled={disabled}
              style={[styles.scope, active && styles.scopeActive, disabled && { opacity: 0.4 }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled }}
            >
              <Text style={[styles.scopeText, { color: active ? C.black : C.text }]} numberOfLines={1}>{sc.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!myKey && !loading && <T v="small" style={{ marginTop: 8 }}>Вкажи свій заклад у профілі, щоб шукати студентів з інших закладів.</T>}
      {universities.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
          {universities.map(u => (
            <Chip key={u.key} label={`${u.short} · ${u.count}`} active={uniFilter === u.key} color={C.pink} onPress={() => setUniFilter(cur => (cur === u.key ? null : u.key))} />
          ))}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {FILTERS.map(f => <Chip key={f} label={f} active={filter === f} onPress={() => setFilter(f)} />)}
      </ScrollView>

      {(loading || searchingRemote) && <ActivityIndicator color={C.yellow} style={{ marginTop: loading ? 30 : 14 }} />}
      {!!loadError && <T v="small" color={C.red} style={{ marginTop: 16 }}>{loadError}</T>}

      {recommended.length > 0 && (
        <>
          <T v="label" style={styles.section}>РЕКОМЕНДОВАНІ</T>
          <View style={styles.recRow}>
            {recommended.map(s => {
              const color = accentFor(s.id);
              return (
                <Pressable key={s.id} onPress={() => open(s.id)} style={[styles.recCard, { borderColor: color }]} accessibilityRole="button" accessibilityLabel={`${s.name}, спільних інтересів: ${shared(s)}`}>
                  <Avatar name={s.name} url={s.avatar_url} color={color} size={42} />
                  <T v="bold" numberOfLines={1} style={{ marginTop: 10, fontSize: 13 }}>{s.name.split(' ')[0]}</T>
                  <T v="small" numberOfLines={1}>{courseText(s.course) || s.specialty}</T>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      <T v="label" style={styles.section}>{scope === 'other' ? 'З ІНШИХ ЗАКЛАДІВ' : scope === 'mine' ? 'З МОГО ЗАКЛАДУ' : 'УСІ ГРАВЦІ'} · {filtered.length}</T>
      {!loading && filtered.length === 0 && !loadError && (
        <Empty icon="search" title="НІКОГО НЕ ЗНАЙДЕНО" text="Спробуй інший запит або фільтр." />
      )}
      {filtered.map(s => (
        <Panel key={s.id} style={{ marginBottom: 12 }} onPress={() => open(s.id)} accessibilityLabel={`Профіль: ${s.name}`}>
          <View style={styles.row}>
            <Avatar name={s.name} url={s.avatar_url} color={accentFor(s.id)} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bold" numberOfLines={1}>{s.name}</T>
              <T v="small" numberOfLines={1}>{[s.specialty, courseText(s.course)].filter(Boolean).join(' · ') || 'Студент'}</T>
              {!!s.university && (
                <T v="small" numberOfLines={1} color={myKey && uniKey(s.university) !== myKey ? C.pink : C.muted}>{s.university}</T>
              )}
              {s.interests.length > 0 && (
                <View style={styles.tags}>
                  {s.interests.slice(0, 3).map(i => <Tag key={i} label={cleanInterest(i)} color={mine.has(norm(i)) ? C.yellow : C.cyan} />)}
                </View>
              )}
            </View>
            <PixelIcon name="play" color={C.yellow} size={14} />
          </View>
        </Panel>
      ))}
      {hasMore && query.length < 2 && !loading && (
        <PixelButton title="ПОКАЗАТИ ЩЕ" variant="outline" color={C.cyan} loading={loadingMore} onPress={() => void loadMore()} style={{ marginTop: 6 }} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 18, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  badge: { position: 'absolute', top: -7, right: -7, backgroundColor: C.pink, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { fontFamily: F.bodyBold, fontSize: 11, color: C.black },
  chipsScroll: { marginHorizontal: -18, marginTop: 14 },
  scopes: { flexDirection: 'row', gap: 6, marginTop: 14 },
  scope: { flex: 1, minHeight: 40, borderWidth: 2, borderColor: C.pink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  scopeActive: { backgroundColor: C.pink },
  scopeText: { fontFamily: F.bodyBold, fontSize: 11 },
  chips: { paddingHorizontal: 18, gap: 8 },
  section: { marginTop: 22, marginBottom: 12 },
  recRow: { flexDirection: 'row', gap: 10 },
  recCard: { flex: 1, borderWidth: 3, borderRadius: 6, backgroundColor: C.panel, alignItems: 'center', padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
});
