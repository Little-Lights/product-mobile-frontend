import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated as NativeAnimated,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motionTiming } from '@/theme/motion';

const AnimatedPressable = NativeAnimated.createAnimatedComponent(Pressable);
const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.cubic);

/** Short entrance used across Learn. Honors reduced motion and stays out of the way of taps. */
export function LearnEnter({
  children,
  delay = 0,
  from = 'down',
  style,
}: {
  children: ReactNode;
  delay?: number;
  from?: 'down' | 'up';
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const motion = from === 'up' ? FadeInUp : FadeInDown;
  const skipEnter = reduced || Platform.OS === 'web';
  return (
    <Animated.View
      style={style}
      entering={
        skipEnter
          ? undefined
          : motion
              .duration(280)
              .delay(delay)
              .easing(easeOut)
              .withInitialValues({ opacity: 0, translateY: from === 'up' ? -12 : 14 })
      }>
      {children}
    </Animated.View>
  );
}

/** Soft press scale for Learn cards and tiles. */
export function LearnPress({
  children,
  style,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new NativeAnimated.Value(1));
  const pressTo = (toValue: number, duration: number) => {
    NativeAnimated.timing(scale, { toValue, duration, useNativeDriver: true }).start();
  };
  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(event) => {
        if (!reduced && !disabled) pressTo(0.975, 90);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressTo(1, 140);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

/** Fade a control in or out without unmounting it. */
export function LearnFade({
  show,
  children,
  style,
  pointerEvents,
}: {
  show: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(show ? 1 : 0);
  useEffect(() => {
    opacity.value = reduced ? (show ? 1 : 0) : withTiming(show ? 1 : 0, { duration: 180, easing: easeOut });
  }, [opacity, reduced, show]);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View pointerEvents={pointerEvents ?? (show ? 'auto' : 'none')} style={[style, anim]}>
      {children}
    </Animated.View>
  );
}

/** Keep a view mounted long enough for its close animation to finish. */
export function useLearnPresence(show: boolean, hold = 220) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(show);
  if (show && !mounted) setMounted(true);
  useEffect(() => {
    if (show) return;
    const wait = reduced ? 0 : hold;
    const timer = setTimeout(() => setMounted(false), wait);
    return () => clearTimeout(timer);
  }, [hold, reduced, show]);
  return mounted;
}

/** Slide a dock or pick bar up into place, then back down when it closes. */
export function LearnDock({
  show,
  children,
  style,
}: {
  show: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(show ? 1 : 0);
  useEffect(() => {
    progress.value = reduced
      ? show
        ? 1
        : 0
      : withTiming(show ? 1 : 0, {
          duration: show ? motionTiming.sheet : 200,
          easing: show ? easeOut : easeIn,
        });
  }, [progress, reduced, show]);
  const anim = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 16 }],
  }));
  return (
    <Animated.View pointerEvents={show ? 'auto' : 'none'} style={[style, anim]}>
      {children}
    </Animated.View>
  );
}

/** Soft pop for ticks, badges, and other small selected marks. */
export function LearnPop({
  show,
  children,
  style,
}: {
  show: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(show ? 1 : 0);
  useEffect(() => {
    progress.value = reduced ? (show ? 1 : 0) : withTiming(show ? 1 : 0, { duration: 160, easing: easeOut });
  }, [progress, reduced, show]);
  const anim = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.72 + progress.value * 0.28 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[style, anim]}>
      {children}
    </Animated.View>
  );
}

/** Overlay fade plus a short sheet rise. Used by Learn sheets that are not the shared modal. */
export function useLearnSheetMotion(open: boolean) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    progress.value = reduced
      ? open
        ? 1
        : 0
      : withTiming(open ? 1 : 0, {
          duration: open ? motionTiming.sheet : 220,
          easing: open ? easeOut : easeIn,
        });
  }, [open, progress, reduced]);
  const overlay = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 28 }],
  }));
  return { overlay, sheet };
}
