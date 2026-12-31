import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';

import { grantPoint } from '@/api/endpoints/games';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const px = (value: number) => value;

/** Quiz helpers shared with the parent lesson quiz (moved out of the old child mode). */

export function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID();
  const bytes = new Uint8Array(16);
  if (cryptoObj?.getRandomValues) cryptoObj.getRandomValues(bytes);
  else {
    for (let index = 0; index < 16; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  const sixth = bytes[6] ?? 0;
  const eighth = bytes[8] ?? 0;
  bytes[6] = (sixth & 0x0f) | 0x40;
  bytes[8] = (eighth & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function useAnswerPoints(gameKey: string) {
  const session = useSession();
  const client = useQueryClient();
  const childId = session.activeChild?.id ?? 0;
  const refs = useRef<Record<string, string>>({});
  const [score, setScore] = useState(0);
  const [burst, setBurst] = useState(0);
  const award = useCallback(
    async (slot: string) => {
      if (refs.current[slot]) return 0;
      const ref = newId();
      refs.current[slot] = ref;
      if (childId <= 0) {
        delete refs.current[slot];
        return 0;
      }
      try {
        const result = await grantPoint({ child_id: childId, game_key: gameKey, ref_id: ref });
        const earned = result.coins_earned ?? 0;
        if (earned > 0) {
          setScore((value) => value + earned);
          setBurst((value) => value + 1);
        }
        void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
        return earned;
      } catch {
        delete refs.current[slot];
        return 0;
      }
    },
    [childId, client, gameKey],
  );
  const reset = useCallback(() => {
    refs.current = {};
    setScore(0);
    setBurst(0);
  }, []);
  return { award, reset, score, burst };
}

export function ScorePill({ score, burst }: { score: number; burst: number }) {

  const lift = px(10);
  const pop = useSharedValue(0);
  useEffect(() => {
    if (burst === 0) return;
    pop.value = withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 520 }));
  }, [burst, pop]);
  const anim = useAnimatedStyle(() => ({
    opacity: pop.value,
    transform: [{ translateY: (1 - pop.value) * lift }],
  }));
  return (
    <View style={{ minWidth: px(64), height: px(32), alignItems: 'flex-end', justifyContent: 'center' }}>
      <Animated.Text
        style={[
          {
            position: 'absolute',
            right: 0,
            top: px(-16),
            fontFamily: fontFamily.nunito,
            fontWeight: '800',
            fontSize: px(16),
            color: '#E2572F',
          },
          anim,
        ]}>
        +1
      </Animated.Text>
      <View
        style={{
          height: px(32),
          paddingHorizontal: px(10),
          borderRadius: px(16),
          backgroundColor: '#FFF3D6',
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(4),
        }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(14), color: '#C45A1A' }}>★</Text>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#C45A1A' }}>{String(score)}</Text>
      </View>
    </View>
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
