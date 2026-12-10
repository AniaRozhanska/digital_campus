
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const sections: {
  title: string;
  subtitle: string;
  icon: IconName;
  route: '/(tabs)/map' | '/(tabs)/students' | '/(tabs)/chats' | '/(tabs)/profile';
}[] = [
  {
    title: 'Місця',
    subtitle: 'Карта Львова',
    icon: 'location-outline',
    route: '/(tabs)/map',
  },
  {
    title: 'Студенти',
    subtitle: 'Нові знайомства',
    icon: 'people-outline',
    route: '/(tabs)/students',
  },
  {
    title: 'Чати',
    subtitle: 'Спілкування',
    icon: 'chatbubbles-outline',
    route: '/(tabs)/chats',
  },
  {
    title: 'Профіль',
    subtitle: 'Твоя інформація',
    icon: 'person-outline',
    route: '/(tabs)/profile',
  },
];

export default function HomeTab() {
  const isDark = useColorScheme() === 'dark';

  const background = isDark ? '#101827' : '#F5F7FC';
  const surface = isDark ? '#1D2A40' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#252047';
  const secondary = isDark ? '#C8D3E5' : '#686184';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: background }}
      contentContainerStyle={styles.container}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.brand}>DIGITAL CAMPUS</Text>

          <Text style={[styles.title, { color: textColor }]}>
            Привіт, студенте! 👋
          </Text>

          <Text style={[styles.subtitle, { color: secondary }]}>
            Твій студентський простір
          </Text>
        </View>

        <Pressable
          style={styles.avatar}
          onPress={() => router.push('/(tabs)/profile')}
        >
          <Ionicons name="person-outline" size={25} color="#7659ED" />
        </Pressable>
      </View>

      <LinearGradient
        colors={['#9575FF', '#536BFF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.banner}
      >
        <Text style={styles.bannerTitle}>
          Відкривай своє місто
        </Text>

        <Text style={styles.bannerDescription}>
          Знаходь цікаві місця, знайомся зі студентами та спілкуйся.
        </Text>

        <Pressable
          style={styles.bannerButton}
          onPress={() => router.push('/(tabs)/map')}
        >
          <Text style={styles.bannerButtonText}>
            Дослідити Львів
          </Text>

          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>
      </LinearGradient>

      <Text style={[styles.sectionTitle, { color: textColor }]}>
        Можливості
      </Text>

      <View style={styles.grid}>
        {sections.map((section) => (
          <Pressable
            key={section.title}
            style={[styles.card, { backgroundColor: surface }]}
            onPress={() => router.push(section.route)}
          >
            <View style={styles.cardIcon}>
              <Ionicons
                name={section.icon}
                size={26}
                color="#7659ED"
              />
            </View>

            <Text style={[styles.cardTitle, { color: textColor }]}>
              {section.title}
            </Text>

            <Text style={[styles.cardSubtitle, { color: secondary }]}>
              {section.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    paddingTop: 55,
    paddingBottom: 35,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  headerText: {
    flex: 1,
  },
  brand: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#8265F5',
    marginBottom: 10,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E7E0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  banner: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 32,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    marginBottom: 12,
  },
  bannerDescription: {
    color: '#F0EBFF',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 20,
  },
  bannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  bannerButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    minHeight: 155,
  },
  cardIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#EEE9FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardSubtitle: {
    fontSize: 13,
  },
});
