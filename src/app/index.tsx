import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blink, CoinRun, DropLetters, Float, Rise, Starfield } from '../components/arcade/intro';
import { GradCap } from '../components/arcade/pixel';
import { C, F } from '../components/arcade/theme';
import { Girder, PixelButton, T } from '../components/arcade/ui';

// 01 СТАРТ: заставка з анімацією. «Нова гра» — реєстрація, «Продовжити» — вхід.
export default function StartScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 30, paddingBottom: insets.bottom + 16 }]}>
      <Starfield count={46} />

      <Rise delay={100} distance={-20}>
        <T v="tiny" style={styles.top}>
          <Text style={{ color: C.red }}>1UP </Text>МОБІЛЬНИЙ ЗАСТОСУНОК ДЛЯ СТУДЕНТІВ
        </T>
      </Rise>

      <View style={styles.center}>
        <Float delay={200}><GradCap pixel={6} /></Float>
        <View style={{ alignItems: 'center', marginTop: 34 }}>
          <DropLetters text="DIGITAL" startDelay={700} style={[styles.logo, { color: C.yellow, textShadowColor: C.red }]} />
          <DropLetters text="CAMPUS" startDelay={1300} style={[styles.logo, { color: C.cyan, textShadowColor: C.blue }]} />
        </View>
        <Rise delay={2000}>
          <T v="bold" style={styles.tagline}>Знаходь друзів, місця{'\n'}й однодумців у Львові</T>
        </Rise>
        <CoinRun mascot="byte" style={{ alignSelf: 'stretch', marginTop: 22 }} />
      </View>

      <View style={{ gap: 16 }}>
        <Rise delay={2200}><PixelButton title="НОВА ГРА" icon="plus" onPress={() => router.push('/register')} /></Rise>
        <Rise delay={2350}><PixelButton title="ПРОДОВЖИТИ" icon="play" variant="outline" onPress={() => router.push('/login')} /></Rise>
        <Rise delay={2500}><T v="small" style={{ textAlign: 'center' }}>Нова гра — реєстрація · Продовжити — вхід</T></Rise>
        <Blink delay={2700}><T v="label" color={C.pink} style={{ textAlign: 'center', marginTop: 8 }}>ГРАВЕЦЬ 1 — ГОТОВИЙ</T></Blink>
      </View>

      <Girder style={styles.girder} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24 },
  top: { textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { fontFamily: F.pixel, fontSize: 30, lineHeight: 40, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  tagline: { textAlign: 'center', marginTop: 22, fontSize: 15, lineHeight: 22 },
  girder: { marginTop: 24, marginHorizontal: -24 },
});
