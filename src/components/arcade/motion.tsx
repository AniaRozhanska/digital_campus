// Анімації гравця: живий маскот, «+N монет», лічильник, що набігає, і святкування нового рівня.
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import type { MascotId } from '../../lib/game';
import { MascotSprite, PixelIcon } from './pixel';
import { C, F } from './theme';

// Маскот, що «дихає» (підстрибує на місці) і радіє, коли на нього натиснути.
export function AnimatedMascot({ mascot, size = 112, idle = true, onPress, accessibilityLabel }: {
  mascot: MascotId; size?: number; idle?: boolean; onPress?: () => void; accessibilityLabel?: string;
}) {
  const reduced = useReducedMotion();
  const bob = useSharedValue(0);
  const jump = useSharedValue(0);
  const squash = useSharedValue(1);
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (!idle || reduced) { bob.set(0); return; }
    bob.set(withRepeat(withSequence(
      withTiming(-5, { duration: 650, easing: Easing.inOut(Easing.quad) }),
      withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) }),
    ), -1));
    return () => cancelAnimation(bob);
  }, [idle, reduced, bob]);

  // Новий герой — невеликий стрибок, щоб було видно зміну.
  useEffect(() => {
    if (reduced) return;
    jump.set(withSequence(withTiming(-14, { duration: 160 }), withSpring(0, { damping: 6, stiffness: 180 })));
  }, [mascot, reduced, jump]);

  const celebrate = () => {
    onPress?.();
    if (reduced) return;
    squash.set(withSequence(withTiming(0.82, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    jump.set(withSequence(
      withDelay(70, withTiming(-28, { duration: 200, easing: Easing.out(Easing.quad) })),
      withSpring(0, { damping: 7, stiffness: 160 }),
    ));
    tilt.set(withSequence(withTiming(-10, { duration: 90 }), withTiming(10, { duration: 120 }), withTiming(-6, { duration: 100 }), withSpring(0)));
  };

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: bob.value + jump.value },
      { scaleY: squash.value },
      { scaleX: 2 - squash.value },
      { rotate: `${tilt.value}deg` },
    ],
  }));

  return (
    <Pressable onPress={celebrate} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? 'Маскот'} hitSlop={8}>
      <Animated.View style={style}><MascotSprite mascot={mascot} size={size} /></Animated.View>
    </Pressable>
  );
}

// Число, що плавно «набігає» до нового значення (монети, XP).
export function useCountUp(target: number | null | undefined, duration = 700) {
  const [shown, setShown] = useState(target ?? 0);
  const from = useRef(target ?? 0);
  useEffect(() => {
    if (target == null) return;
    const start = from.current;
    if (start === target) return;
    const t0 = Date.now();
    let frame = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - t0) / duration);
      setShown(Math.round(start + (target - start) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return shown;
}

// «+N» з монеткою, що вилітає вгору й зникає. Спрацьовує щоразу, коли змінюється popKey.
export function RewardPop({ amount, popKey }: { amount: number; popKey: number }) {
  const y = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.6);

  useEffect(() => {
    if (!popKey || amount <= 0) return;
    y.set(0);
    opacity.set(withSequence(withTiming(1, { duration: 120 }), withDelay(700, withTiming(0, { duration: 400 }))));
    scale.set(withSequence(withSpring(1.25, { damping: 6 }), withTiming(1, { duration: 150 })));
    y.set(withTiming(-46, { duration: 1200, easing: Easing.out(Easing.cubic) }));
  }, [popKey, amount, y, opacity, scale]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }, { scale: scale.value }] }));

  return (
    <Animated.View pointerEvents="none" style={[styles.pop, style]}>
      <PixelIcon name="coin" color={C.yellow} size={16} />
      <Text style={styles.popText}>+{amount}</Text>
    </Animated.View>
  );
}

// Святкування нового рівня: великий напис, що пульсує, і монетки, які розлітаються.
export function LevelUpOverlay({ level, visible, onClose }: { level: number; visible: boolean; onClose: () => void }) {
  const scale = useSharedValue(0.3);
  const glow = useSharedValue(1);

  useEffect(() => {
    if (!visible) return;
    scale.set(withSequence(withSpring(1.15, { damping: 5, stiffness: 140 }), withSpring(1)));
    glow.set(withRepeat(withSequence(withTiming(0.45, { duration: 260 }), withTiming(1, { duration: 260 })), -1));
    const t = setTimeout(onClose, 2600);
    return () => { clearTimeout(t); cancelAnimation(glow); };
  }, [visible, onClose, scale, glow]);

  const titleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityRole="button" accessibilityLabel={`Новий рівень ${level}. Натисни, щоб закрити`}>
        {visible && Array.from({ length: 10 }, (_, i) => <FlyingCoin key={i} index={i} />)}
        <Animated.View style={titleStyle}>
          <Animated.Text style={[styles.levelSmall, glowStyle]}>НОВИЙ РІВЕНЬ!</Animated.Text>
          <Text style={styles.levelBig}>РІВ. {level}</Text>
        </Animated.View>
        <Text style={styles.levelHint}>Так тримати — продовжуй знайомитися</Text>
      </Pressable>
    </Modal>
  );
}

function FlyingCoin({ index }: { index: number }) {
  const angle = (index / 10) * Math.PI * 2;
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(index * 40, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [index, p]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value * 0.8,
    transform: [
      { translateX: Math.cos(angle) * 150 * p.value },
      { translateY: Math.sin(angle) * 150 * p.value + 60 * p.value * p.value },
      { rotate: `${p.value * 360}deg` },
    ],
  }));
  return <Animated.View style={[styles.flying, style]}><PixelIcon name="coin" color={C.yellow} size={22} /></Animated.View>;
}

const styles = StyleSheet.create({
  pop: { position: 'absolute', top: -6, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  popText: { fontFamily: F.display, fontSize: 14, color: C.yellow, textShadowColor: C.black, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 },
  overlay: { flex: 1, backgroundColor: '#07071AEE', alignItems: 'center', justifyContent: 'center', gap: 18 },
  levelSmall: { fontFamily: F.display, fontSize: 18, color: C.cyan, textAlign: 'center' },
  levelBig: { fontFamily: F.pixel, fontSize: 34, lineHeight: 48, color: C.yellow, textAlign: 'center', marginTop: 10, textShadowColor: C.pink, textShadowOffset: { width: 4, height: 4 }, textShadowRadius: 0 },
  levelHint: { fontFamily: F.body, fontSize: 13, color: C.muted },
  flying: { position: 'absolute', top: '50%', left: '50%', marginLeft: -11, marginTop: -11 },
});

// Картки списків плавно з'являються знизу одна за одною.
export function Appear({ index = 0, children, style }: { index?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    p.set(withDelay(Math.min(index, 8) * 60, withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })));
  }, [index, reduced, p]);
  const animated = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 16 }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

