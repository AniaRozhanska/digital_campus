
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useColorScheme,
  StatusBar,
} from 'react-native';

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const backgroundColors = isDark
    ? (['#101827', '#242052', '#49369B'] as const)
    : (['#F5F7FF', '#E8E5FF', '#D5E4FF'] as const);

  const textColor = isDark ? '#FFFFFF' : '#252047';

  return (
    <LinearGradient
      colors={backgroundColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View style={styles.circleTop} />
      <View style={styles.circleBottom} />

      <View style={styles.content}>
        <LinearGradient
          colors={['#9575FF', '#536BFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.logo}
        >
          <Text style={styles.logoEmoji}>🎓</Text>
        </LinearGradient>

        <Text style={[styles.brand, { color: textColor }]}>
          IT College
        </Text>

        <Text style={styles.brandAccent}>
          Student
        </Text>

        <Text style={[styles.tagline, { color: textColor }]}>
          Твій коледж. Твої люди.
          {'\n'}
          Твоє місто.
        </Text>

        <Text
          style={[
            styles.description,
            { color: isDark ? '#D5D3EF' : '#686184' },
          ]}
        >
          Знаходь нових друзів, відкривай цікаві місця
          та досліджуй студентський Львів.
        </Text>
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={() => router.push('/register')}
          style={({ pressed }) => [
            styles.buttonWrapper,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <LinearGradient
            colors={['#9471FF', '#536BFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Розпочати
            </Text>
            <Text style={styles.arrow}>→</Text>
          </LinearGradient>
        </Pressable>

        <Text
          style={[
            styles.footerText,
            { color: isDark ? '#D5D3EF' : '#686184' },
          ]}
        >
          Твій студентський простір починається тут
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 28,
    overflow: 'hidden',
  },

  circleTop: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#9471FF',
    opacity: 0.12,
    top: -100,
    right: -120,
  },

  circleBottom: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: '#536BFF',
    opacity: 0.12,
    bottom: -90,
    left: -120,
  },

  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
  },

  logo: {
    width: 112,
    height: 112,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 34,
    shadowColor: '#7056E8',
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },

  logoEmoji: {
    fontSize: 56,
  },

  brand: {
    fontSize: 43,
    fontWeight: '800',
    letterSpacing: -1.5,
    textAlign: 'center',
  },

  brandAccent: {
    fontSize: 43,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: '#8265F5',
    marginBottom: 24,
  },

  tagline: {
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 31,
    marginBottom: 18,
  },

  description: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 310,
  },

  footer: {
    paddingBottom: 48,
    alignItems: 'center',
  },

  buttonWrapper: {
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
  },

  button: {
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },

  arrow: {
    color: '#FFFFFF',
    fontSize: 25,
  },

  footerText: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 20,
  },
});
