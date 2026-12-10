import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, useColorScheme, ActivityIndicator, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

type SearchScope = 'college' | 'city';
type StudentProfile = { id: string; name: string; university: string; specialty: string; course: string; bio: string; interests: string[]; avatar: string; avatar_url: string | null };
const normalizeInterest = (value: string) => value.replace(/^[^\p{L}\p{N}]+/u, '').trim().toLocaleLowerCase('uk');
const normalizeCollege = (value: string) => value.trim().toLocaleLowerCase('uk');

export default function StudentsScreen() {
  const isDark = useColorScheme() === 'dark';
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<SearchScope>('city');
  const [myUniversity, setMyUniversity] = useState('');
  const [myInterests, setMyInterests] = useState<string[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true); setLoadError('');
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Увійди в акаунт, щоб шукати студентів.');
        const { data: own, error: ownError } = await supabase.from('profiles')
          .select('university, interests').eq('id', user.id).maybeSingle();
        if (ownError) throw ownError;
        const { data, error } = await supabase.from('profiles')
          .select('id, name, university, specialty, course, bio, interests, avatar_url')
          .neq('id', user.id).order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        if (!active) return;
        setMyUniversity(own?.university ?? '');
        setMyInterests(Array.isArray(own?.interests) ? own.interests : []);
        setStudents((data ?? []).filter(item => typeof item.name === 'string' && item.name.trim().length > 0).map(item => ({
          id: item.id, name: item.name ?? '', university: item.university ?? '',
          specialty: item.specialty ?? '', course: item.course ?? '', bio: item.bio ?? '',
          interests: Array.isArray(item.interests) ? item.interests : [], avatar: '🎓', avatar_url: item.avatar_url ?? null,
        })));
      } catch (error) {
        if (active) { setLoadError(error instanceof Error ? error.message : 'Не вдалося завантажити студентів'); setStudents([]); }
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, []));
  const myInterestSet = useMemo(() => new Set(myInterests.map(normalizeInterest)), [myInterests]);
  const sharedInterests = useCallback((interests: string[]) =>
    interests.filter(interest => myInterestSet.has(normalizeInterest(interest))), [myInterestSet]);
  const background = isDark ? '#101827' : '#F5F7FC';
  const surface = isDark ? '#1D2A40' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#252047';
  const secondary = isDark ? '#C8D3E5' : '#686184';
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('uk');
    return students.filter(student => {
      const matchesScope = scope === 'city' || (!!myUniversity.trim() && normalizeCollege(student.university) === normalizeCollege(myUniversity));
      const searchableText = [student.name, student.university, student.specialty, student.course, ...student.interests].join(' ').toLocaleLowerCase('uk');
      return matchesScope && searchableText.includes(query);
    }).sort((a,b) => sharedInterests(b.interests).length - sharedInterests(a.interests).length);
  }, [students, search, scope, myUniversity, sharedInterests]);
  const topRecommendations = filteredStudents.filter(student => sharedInterests(student.interests).length > 0).slice(0,3);
  const openStudent = (id: string) => router.push({ pathname: '/student/[id]', params: { id } });
  return (

    <ScrollView

style={{ flex: 1, backgroundColor: background }}

contentContainerStyle={styles.container}

keyboardShouldPersistTaps="handled"

    >

      <View style={styles.header}>

        <Text style={styles.brand}>DIGITAL CAMPUS</Text>

        <Text style={[styles.title, { color: textColor }]}>

          Студенти 👋

        </Text>

        <Text style={[styles.subtitle, { color: secondary }]}>

          Знаходь зареєстрованих студентів Digital Campus

        </Text>

      </View>

      <View style={[styles.scopeWrap, { backgroundColor: surface }]}>

        {([['college', 'Мій заклад'], ['city', 'Усі студенти']] as const).map(([value, label]) => (

          <Pressable

key={value}

accessibilityRole="button"

accessibilityState={{ selected: scope === value }}

onPress={() => setScope(value)}

style={[styles.scopeButton, scope === value && styles.scopeActive]}

          >

            <Text style={[styles.scopeText, { color: scope === value ? '#FFFFFF' : textColor }]}>{label}</Text>

          </Pressable>

        ))}

      </View>

      <View style={[styles.searchBox, { backgroundColor: surface }]}>

        <Ionicons name="search-outline" size={21} color="#8265F5" />

        <TextInput

value={search}

onChangeText={setSearch}

placeholder="Ім’я, університет, інтереси..."

placeholderTextColor="#9693A8"

style={[styles.searchInput, { color: textColor }]}

autoCorrect={false}

returnKeyType="search"

        />

        {search.length > 0 && (

          <Pressable onPress={() => setSearch('')}>

            <Ionicons name="close-circle" size={20} color={secondary} />

          </Pressable>

        )}

      </View>

      {!loading && myInterests.length === 0 && (

        <View style={[styles.tipBox, { backgroundColor: surface }]}>

          <Ionicons name="sparkles-outline" size={19} color="#8265F5" />

          <Text style={[styles.tipText, { color: secondary }]}>Додай інтереси у своєму профілі — і ми підберемо студентів зі спільними захопленнями.</Text>

        </View>

      )}

      {topRecommendations.length > 0 && (

        <View style={styles.recommendationsSection}>

          <View style={styles.recommendationsHeading}>

            <Ionicons name="sparkles" size={20} color="#8265F5" />

            <Text style={[styles.recommendationsTitle, { color: textColor }]}>Тобі можуть сподобатися</Text>

          </View>

          <Text style={[styles.recommendationsSubtitle, { color: secondary }]}>

            Студенти зі спільними інтересами

          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationsList}>

            {topRecommendations.map((student) => {

              const count = sharedInterests(student.interests).length;

              return (

                <Pressable

key={student.id}

onPress={() => openStudent(student.id)}

style={[styles.recommendationCard, { backgroundColor: surface }]}

accessibilityRole="button"

accessibilityLabel={`Відкрити анкету: ${student.name}`}

                >

                  <View style={styles.recommendationAvatar}>

                    {student.avatar_url ? <Image source={{ uri: student.avatar_url }} style={{ width: 58, height: 58, borderRadius: 18 }} /> : <Text style={styles.recommendationEmoji}>{student.avatar}</Text>}

                  </View>

                  <Text numberOfLines={1} style={[styles.recommendationName, { color: textColor }]}>

                    {student.name}

                  </Text>

                  <Text numberOfLines={1} style={[styles.recommendationUniversity, { color: secondary }]}>

                    {student.university || 'Заклад не вказано'}

                  </Text>

                  <View style={styles.recommendationMatch}>

                    <Ionicons name="heart" size={12} color="#8265F5" />

                    <Text style={styles.recommendationMatchText}>

                      {count} {count === 1 ? 'спільний інтерес' : count < 5 ? 'спільні інтереси' : 'спільних інтересів'}

                    </Text>

                  </View>

                </Pressable>

              );

            })}

          </ScrollView>

        </View>

      )}

      <View style={styles.resultsHeader}>

        <Text style={[styles.sectionTitle, { color: textColor }]}>

          Знайомства

        </Text>

        <Text style={[styles.resultsCount, { color: secondary }]}>

          Знайдено: {loading ? "..." : filteredStudents.length}

        </Text>

      </View>

      {loading && <ActivityIndicator color="#8265F5" size="large" style={{ marginTop: 25 }} />}
    {!!loadError && <Pressable onPress={() => Alert.alert('Помилка Supabase', loadError)} style={styles.emptyState}><Text style={[styles.emptyTitle, { color: textColor }]}>Помилка завантаження</Text><Text style={[styles.emptyDescription, { color: secondary }]}>{loadError}</Text></Pressable>}
    {!loading && !loadError && filteredStudents.map((student) => (

        <Pressable

key={student.id}

onPress={() => openStudent(student.id)}

style={[styles.studentCard, { backgroundColor: surface }]}

        >

          <View style={styles.studentTop}>

            <View style={styles.avatar}>

              {student.avatar_url ? <Image source={{ uri: student.avatar_url }} style={{ width: 61, height: 61, borderRadius: 20 }} /> : <Text style={styles.avatarEmoji}>{student.avatar}</Text>}

            </View>

            <View style={styles.studentInfo}>

              <Text style={[styles.studentName, { color: textColor }]}>

                {student.name}

              </Text>

              <Text

style={[styles.studentUniversity, { color: secondary }]}

              >

                {student.university || 'Заклад не вказано'}

              </Text>

            </View>

          </View>

          {sharedInterests(student.interests).length > 0 && (

            <View style={styles.matchRow}>

              <Ionicons name="heart" size={15} color="#8265F5" />

              <Text style={styles.matchText}>{sharedInterests(student.interests).length} {sharedInterests(student.interests).length === 1 ? 'спільний інтерес' : sharedInterests(student.interests).length < 5 ? 'спільні інтереси' : 'спільних інтересів'}</Text>

            </View>

          )}

          <View style={styles.detailRow}>

            <Ionicons

name="school-outline"

size={17}

color="#8265F5"

            />

            <Text style={[styles.detailText, { color: textColor }]}>

              {student.specialty || 'Спеціальність не вказана'}{student.course ? ` · ${student.course} курс` : ''}

            </Text>

          </View>

          <View style={styles.interests}>

            {student.interests.map((interest) => (

              <View key={interest} style={styles.interestChip}>

                <Text style={styles.interestText}>{interest}</Text>

              </View>

            ))}

          </View>

        </Pressable>

      ))}

      {!loading && !loadError && filteredStudents.length === 0 && (

        <View style={styles.emptyState}>

          <Ionicons

name="people-outline"

size={46}

color="#8265F5"

          />

          <Text style={[styles.emptyTitle, { color: textColor }]}>

            Нікого не знайдено

          </Text>

          <Text style={[styles.emptyDescription, { color: secondary }]}>

            Спробуй змінити пошук або режим перегляду. Відображаються лише зареєстровані студенти, які заповнили ім’я.

          </Text>

        </View>

      )}

    </ScrollView>

  );

}

const styles = StyleSheet.create({

  recommendationsSection: { marginBottom: 25 },

  recommendationsHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, marginBottom: 5 },

  recommendationsTitle: { fontSize: 18, fontWeight: '800', flexShrink: 1 },

  recommendationsSubtitle: { fontSize: 12, paddingHorizontal: 22, marginBottom: 14 },

  recommendationsList: { paddingHorizontal: 22, gap: 12 },

  recommendationCard: { width: 170, borderRadius: 20, padding: 14, alignItems: 'center' },

  recommendationAvatar: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },

  recommendationEmoji: { fontSize: 29 },

  recommendationName: { fontSize: 14, fontWeight: '800', textAlign: 'center', width: '100%' },

  recommendationUniversity: { fontSize: 11, marginTop: 5, textAlign: 'center', width: '100%' },

  recommendationMatch: { marginTop: 11, flexDirection: 'row', alignItems: 'center', gap: 4 },

  recommendationMatchText: { fontSize: 10, color: '#8265F5', fontWeight: '700' },



  tipBox: { marginHorizontal: 22, marginBottom: 18, padding: 14, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },

  tipText: { fontSize: 12, lineHeight: 18, flex: 1 },

  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },

  matchText: { color: '#8265F5', fontWeight: '700', fontSize: 12 },

  scopeWrap: { flexDirection: 'row', marginHorizontal: 22, marginBottom: 18, borderRadius: 17, padding: 5, gap: 5 },

  scopeButton: { flex: 1, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 13, alignItems: 'center' },

  scopeActive: { backgroundColor: '#8265F5' },

  scopeText: { fontSize: 14, fontWeight: '700' },

  container: {

    paddingTop: 55,

    paddingBottom: 40,

  },

  header: {

    paddingHorizontal: 22,

    marginBottom: 23,

  },

  brand: {

    fontSize: 12,

    fontWeight: '800',

    letterSpacing: 2,

    color: '#8265F5',

    marginBottom: 10,

  },

  title: {

    fontSize: 28,

    fontWeight: '800',

    marginBottom: 7,

  },

  subtitle: {

    fontSize: 14,

  },

  searchBox: {

    flexDirection: 'row',

    alignItems: 'center',

    marginHorizontal: 22,

    paddingHorizontal: 15,

    borderRadius: 17,

    height: 54,

    marginBottom: 20,

    gap: 10,

  },

  searchInput: {

    flex: 1,

    fontSize: 14,

  },

  resultsHeader: {

    flexDirection: 'row',

    justifyContent: 'space-between',

    alignItems: 'center',

    paddingHorizontal: 22,

    marginBottom: 16,

  },

  sectionTitle: {

    fontSize: 20,

    fontWeight: '800',

  },

  resultsCount: {

    fontSize: 12,

  },

  studentCard: {

    marginHorizontal: 22,

    marginBottom: 15,

    borderRadius: 22,

    padding: 18,

  },

  studentTop: {

    flexDirection: 'row',

    alignItems: 'center',

    marginBottom: 17,

  },

  avatar: {

    width: 61,

    height: 61,

    borderRadius: 20,

    backgroundColor: '#EEE9FF',

    alignItems: 'center',

    justifyContent: 'center',

    marginRight: 13,

  },

  avatarEmoji: {

    fontSize: 30,

  },

  studentInfo: {

    flex: 1,

  },

  studentName: {

    fontSize: 17,

    fontWeight: '800',

    marginBottom: 5,

  },

  studentUniversity: {

    fontSize: 12,

    lineHeight: 18,

  },

  detailRow: {

    flexDirection: 'row',

    alignItems: 'center',

    gap: 9,

    marginBottom: 15,

  },

  detailText: {

    fontSize: 13,

    flex: 1,

  },

  interests: {

    flexDirection: 'row',

    flexWrap: 'wrap',

    gap: 8,

  },

  interestChip: {

    backgroundColor: '#EEE9FF',

    borderRadius: 15,

    paddingHorizontal: 10,

    paddingVertical: 7,

  },

  interestText: {

    color: '#654AC6',

    fontSize: 12,

    fontWeight: '600',

  },

  emptyState: {

    alignItems: 'center',

    paddingHorizontal: 30,

    paddingVertical: 55,

    gap: 12,

  },

  emptyTitle: {

    fontSize: 19,

    fontWeight: '800',

  },

  emptyDescription: {

    fontSize: 13,

    textAlign: 'center',

  },

});
