import { useEffect, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { usePx } from '@/features/child-mode/components/kit';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

export const gameInk = '#292544';
export const gamePurple = '#8067E8';
export const gameDeep = '#5946B8';
export const gameLavender = '#EDE8FF';
export const gameSky = '#78C9F5';
export const gameMint = '#8ADFC0';
export const gameGold = '#FFD66B';
export const gamePaper = '#FFF9F1';

export function GameProgress({ index, total, tint }: { index: number; total: number; tint: string }) {
  const px = usePx();
  const reduced = useReducedMotion();
  const ratio = useSharedValue((index + 1) / Math.max(1, total));
  useEffect(() => {
    const next = (index + 1) / Math.max(1, total);
    ratio.value = reduced ? next : withTiming(next, { duration: 320 });
  }, [index, ratio, reduced, total]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(8, ratio.value * 100)}%` }));
  return (
    <View style={{ flex: 1, height: px(12), borderRadius: px(6), backgroundColor: 'rgba(255,255,255,0.72)', overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: px(6), backgroundColor: tint }, fill]} />
    </View>
  );
}

export function GameScore({ score, burst }: { score: number; burst: number }) {
  const px = usePx();
  const lift = px(8);
  const reduced = useReducedMotion();
  const pop = useSharedValue(0);
  useEffect(() => {
    if (burst === 0) return;
    pop.value = reduced ? 0 : withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 560 }));
  }, [burst, pop, reduced]);
  const anim = useAnimatedStyle(() => ({
    opacity: pop.value,
    transform: [{ translateY: (1 - pop.value) * -lift }],
  }));
  return (
    <View style={{ minWidth: px(72), height: px(36), alignItems: 'flex-end', justifyContent: 'center' }}>
      <Animated.Text
        style={[
          {
            position: 'absolute',
            right: 0,
            top: px(-18),
            fontFamily: fontFamily.nunito,
            fontWeight: '800',
            fontSize: px(16),
            color: gameDeep,
          },
          anim,
        ]}>
        +1
      </Animated.Text>
      <View
        style={{
          height: px(36),
          paddingHorizontal: px(12),
          borderRadius: px(18),
          backgroundColor: '#FFFFFF',
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(4),
          boxShadow: '0px 8px 16px -12px rgba(89,70,184,0.45)',
        }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#C45A1A' }}>★</Text>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: gameInk }}>{String(score)}</Text>
      </View>
    </View>
  );
}

export function PromptCard({
  text,
  hint,
  onSpeak,
}: {
  text: string;
  hint?: string | null;
  onSpeak: () => void;
}) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Read aloud"
      onPress={onSpeak}
      style={({ pressed }) => ({
        width: '100%',
        backgroundColor: gamePaper,
        borderRadius: px(28),
        padding: px(16),
        transform: [{ scale: pressed ? 0.985 : 1 }],
        boxShadow: '0px 16px 32px -22px rgba(89,70,184,0.45)',
      })}>
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(26), lineHeight: px(32), color: gameInk }}>{text}</Text>
      {hint ? (
        <Text style={{ marginTop: px(8), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(16), color: '#6E6788' }}>{hint}</Text>
      ) : null}
      <View style={{ alignItems: 'flex-end', marginTop: px(8) }}>
        <View
          style={{
            width: px(44),
            height: px(44),
            borderRadius: px(22),
            backgroundColor: gamePurple,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="sound-on" size={px(20)} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}

export function FeedbackLine({ kind }: { kind: 'yes' | 'again' | null }) {
  const px = usePx();
  if (!kind) return null;
  const yes = kind === 'yes';
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={{
        fontFamily: fontFamily.nunito,
        fontWeight: '800',
        fontSize: px(20),
        color: yes ? '#2A6F4D' : gameDeep,
        textAlign: 'center',
      }}>
      {yes ? 'Yes! Great job!' : 'Try again.'}
    </Text>
  );
}

export function GameShake({ token, style, children }: { token: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReducedMotion();
  const shift = useSharedValue(0);
  useEffect(() => {
    if (token === 0 || reduced) return;
    shift.value = withSequence(
      withTiming(-7, { duration: 50 }),
      withTiming(7, { duration: 50 }),
      withTiming(-4, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [reduced, shift, token]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
