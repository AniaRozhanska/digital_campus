
import {
    View,
    Text,
    ScrollView,
    Pressable,
    StyleSheet,
    useColorScheme,
    Alert,
  } from 'react-native';
  
  import { router } from 'expo-router';
  import { LinearGradient } from 'expo-linear-gradient';
  
  export default function HomeScreen() {
    const isDark = useColorScheme() === 'dark';
  
    const background = isDark ? '#101827' : '#F5F7FC';
    const surface = isDark ? '#1D2A40' : '#FFFFFF';
    const textColor = isDark ? '#FFFFFF' : '#252047';
    const secondary = isDark ? '#C8D3E5' : '#686184';
  
    const sections = [
      {
        icon: '📍',
        title: 'Місця',
        description: 'Карта Львова',
      },
      {
        icon: '👥',
        title: 'Студенти',
        description: 'Нові знайомства',
      },
      {
        icon: '💬',
        title: 'Чати',
        description: 'Спілкування',
      },
      {
        icon: '👤',
        title: 'Профіль',
        description: 'Твоя інформація',
      },
    ];
  
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: background }}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>
              DIGITAL CAMPUS
            </Text>
  
            <Text
              style={[
                styles.title,
                { color: textColor },
              ]}
            >
              Привіт, студенте! 👋
            </Text>
  
            <Text
              style={[
                styles.subtitle,
                { color: secondary },
              ]}
            >
              Твій студентський простір
            </Text>
          </View>
  
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>👤</Text>
          </View>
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
            Знаходь цікаві місця, знайомся зі
            студентами та спілкуйся.
          </Text>
  
          <Pressable
            onPress={() =>
              Alert.alert(
                'Digital Campus',
                'Незабаром тут буде пошук студентів!'
              )
            }
          >
            <Text style={styles.bannerLink}>
              Почати знайомство →
            </Text>
          </Pressable>
        </LinearGradient>
  
        <Text
          style={[
            styles.sectionTitle,
            { color: textColor },
          ]}
        >
          Можливості
        </Text>
  
        <View style={styles.grid}>
          {sections.map((section) => (
            <Pressable
              key={section.title}
              style={[
                styles.card,
                { backgroundColor: surface },
              ]}
              onPress={() =>
                Alert.alert(
                  section.title,
                  'Цей розділ ми створимо на наступних етапах.'
                )
              }
            >
              <Text style={styles.cardIcon}>
                {section.icon}
              </Text>
  
              <Text
                style={[
                  styles.cardTitle,
                  { color: textColor },
                ]}
              >
                {section.title}
              </Text>
  
              <Text
                style={[
                  styles.cardDescription,
                  { color: secondary },
                ]}
              >
                {section.description}
              </Text>
            </Pressable>
          ))}
        </View>
  
        <Pressable
          style={styles.logout}
          onPress={() => router.replace('/login')}
        >
          <Text style={styles.logoutText}>
            ← Повернутися до входу
          </Text>
        </Pressable>
      </ScrollView>
    );
  }
  
  const styles = StyleSheet.create({
    container: {
      paddingHorizontal: 22,
      paddingTop: 40,
      paddingBottom: 40,
    },
  
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 30,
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
    },
  
    avatarText: {
      fontSize: 24,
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
  
    bannerLink: {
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
      minHeight: 150,
    },
  
    cardIcon: {
      fontSize: 29,
      marginBottom: 16,
    },
  
    cardTitle: {
      fontSize: 17,
      fontWeight: '700',
      marginBottom: 6,
    },
  
    cardDescription: {
      fontSize: 13,
    },
  
    logout: {
      marginTop: 24,
      alignItems: 'center',
      padding: 14,
    },
  
    logoutText: {
      color: '#8265F5',
      fontWeight: '700',
    },
  });
  