// Анімації заставки й входу: зоряне небо, літери, що падають, маскот, який збирає монети.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  Easing, cancelAnimation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import type { MascotId } from '../../lib/game';
import { MascotSprite, PixelIcon } from './pixel';
import { C } from './theme';

// Псевдовипадкові, але стабільні числа — щоб зірки не «стрибали» між рендерами.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// ── Зоряне небо: квадратні «пікселі», що мерехтять ──
function Star({ i }: { i: number }) {
  const o = useSharedValue(0.15);
  useEffect(() => {
    o.set(withDelay(rand(i, 3) * 2000, withRepeat(withSequence(
      withTiming(1, { duration: 500 + rand(i, 4) * 900 }),
      withTiming(0.15, { duration: 500 + rand(i, 5) * 900 }),
    ), -1)));
    return () => cancelAnimation(o);
  }, [i, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  const size = rand(i, 2) > 0.8 ? 4 : 2;
  const color = [C.white, C.cyan, C.pink, C.yellow][Math.floor(rand(i, 6) * 4)];
  return <Animated.View style={[{ position: 'absolute', left: `${rand(i, 0) * 100}%`, top: `${rand(i, 1) * 100}%`, width: size, height: size, backgroundColor: color }, style]} />;
}

export function Starfield({ count = 40 }: { count?: number }) {
  const reduced = useReducedMotion();
  const stars = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  if (reduced) return null;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{stars.map(i => <Star key={i} i={i} />)}</View>;
}

// ── Літери, що падають по одній і потім «хвилею» підстрибують ──
function Letter({ ch, index, wave, style, startDelay }: { ch: string; index: number; wave: SharedValue<number>; style: StyleProp<TextStyle>; startDelay: number }) {
  const drop = useSharedValue(0);
  useEffect(() => {
    drop.set(withDelay(startDelay + index * 90, withSpring(1, { damping: 7, stiffness: 120 })));
  }, [drop, index, startDelay]);
  const animated = useAnimatedStyle(() => {
    const phase = (wave.get() - index * 0.12) * Math.PI * 2;
    return {
      opacity: Math.min(1, drop.get() * 1.5),
      transform: [
        { translateY: interpolate(drop.get(), [0, 1], [-90, 0]) + Math.sin(phase) * 4 },
        { scale: interpolate(drop.get(), [0, 1], [1.6, 1]) },
      ],
    };
  });
  return <Animated.Text style={[style, animated]}>{ch}</Animated.Text>;
}

export function DropLetters({ text, style, startDelay = 0 }: { text: string; style: StyleProp<TextStyle>; startDelay?: number }) {
  const reduced = useReducedMotion();
  const wave = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    wave.set(withDelay(startDelay + text.length * 90 + 600, withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1, false)));
    return () => cancelAnimation(wave);
  }, [reduced, startDelay, text.length, wave]);
  if (reduced) return <Text style={style}>{text}</Text>;
  return (
    <View style={{ flexDirection: 'row' }} accessible accessibilityRole="header" accessibilityLabel={text}>
      {text.split('').map((ch, i) => <Letter key={i} ch={ch} index={i} wave={wave} style={style} startDelay={startDelay} />)}
    </View>
  );
}

// ── Повільне «плавання» вгору-вниз (шапка, серце) після появи зверху ──
export function Float({ children, delay = 0, amplitude = 6, from = -160 }: { children: ReactNode; delay?: number; amplitude?: number; from?: number }) {
  const reduced = useReducedMotion();
  const enter = useSharedValue(reduced ? 1 : 0);
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    enter.set(withDelay(delay, withSpring(1, { damping: 8, stiffness: 90 })));
    bob.set(withDelay(delay + 900, withRepeat(withSequence(
      withTiming(-amplitude, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
    ), -1)));
    return () => cancelAnimation(bob);
  }, [reduced, delay, amplitude, enter, bob]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
    transform: [{ translateY: interpolate(enter.get(), [0, 1], [from, 0]) + bob.get() }, { rotate: `${interpolate(enter.get(), [0, 1], [-25, 0])}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// ── Поява знизу із затримкою (кнопки, панелі) ──
export function Rise({ children, delay = 0, distance = 40, style }: { children: ReactNode; delay?: number; distance?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    p.set(withDelay(delay, withSpring(1, { damping: 12, stiffness: 110 })));
  }, [reduced, delay, p]);
  const animated = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 1.4), transform: [{ translateY: (1 - p.get()) * distance }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

// ── Миготіння, як «INSERT COIN» на автоматах ──
export function Blink({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    o.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 80 }), withDelay(650, withTiming(0.15, { duration: 80 })), withDelay(250, withTiming(1, { duration: 0 }))), -1)));
    return () => cancelAnimation(o);
  }, [reduced, delay, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// ── Маскот іде доріжкою й збирає монети; монети підстрибують і з'являються знову ──
const COINS = 8;
const WALK_MS = 5200;

function TrailCoin({ index, progress, width }: { index: number; progress: SharedValue<number>; width: number }) {
  const x = ((index + 1) / (COINS + 1)) * width;
  const style = useAnimatedStyle(() => {
    const mascotX = progress.get() * (width + 60) - 30;
    const passed = mascotX > x;
    const sinceTaken = passed ? Math.min(1, (mascotX - x) / 40) : 0;
    return {
      opacity: passed ? 1 - sinceTaken : 1,
      transform: [{ translateY: passed ? -24 * sinceTaken : 0 }, { scale: passed ? 1 + sinceTaken * 0.6 : 1 }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: x - 7, bottom: 6 }, style]}><PixelIcon name="coin" color={C.yellow} size={14} /></Animated.View>;
}

export function CoinRun({ mascot = 'byte', style }: { mascot?: MascotId; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);
  const step = useSharedValue(0);

  useEffect(() => {
    if (reduced || !width) return;
    progress.set(withDelay(1400, withRepeat(withTiming(1, { duration: WALK_MS, easing: Easing.linear }), -1, false)));
    step.set(withRepeat(withTiming(1, { duration: 260, easing: Easing.linear }), -1, true));
    return () => { cancelAnimation(progress); cancelAnimation(step); };
  }, [reduced, width, progress, step]);

  const mascotStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * (width + 60) - 60 },
      { translateY: -Math.abs(Math.sin(step.get() * Math.PI)) * 6 },
      { rotate: `${(step.get() - 0.5) * 10}deg` },
    ],
  }));

  return (
    <View style={[{ height: 56, overflow: 'hidden' }, style]} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessible={false}>
      {width > 0 && Array.from({ length: COINS }, (_, i) => <TrailCoin key={i} index={i} progress={progress} width={width} />)}
      {!reduced && width > 0 && (
        <Animated.View style={[{ position: 'absolute', left: 0, bottom: 2 }, mascotStyle]}>
          <MascotSprite mascot={mascot} size={40} />
        </Animated.View>
      )}
    </View>
  );
}

// ── Пульсація (серце, кнопки) ──
export function Pulse({ children, scale = 1.18, duration = 520 }: { children: ReactNode; scale?: number; duration?: number }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    s.set(withRepeat(withSequence(withTiming(scale, { duration }), withTiming(1, { duration })), -1));
    return () => cancelAnimation(s);
  }, [reduced, scale, duration, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// ── Маскот лізе драбиною вгору й вниз (екран входу) ──
export function Climber({ height, mascot = 'pix' }: { height: number; mascot?: MascotId }) {
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  const sway = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    y.set(withRepeat(withSequence(
      withDelay(500, withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) })),
      withDelay(700, withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.quad) })),
    ), -1));
    sway.set(withRepeat(withTiming(1, { duration: 220 }), -1, true));
    return () => { cancelAnimation(y); cancelAnimation(sway); };
  }, [reduced, y, sway]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -y.get() * height }, { translateX: (sway.get() - 0.5) * 4 }],
  }));
  return <Animated.View style={style}><MascotSprite mascot={mascot} size={32} /></Animated.View>;
}
