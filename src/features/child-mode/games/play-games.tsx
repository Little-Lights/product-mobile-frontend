import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { grantPoint, spendHint, submitMini } from '@/api/endpoints/games';
import { ApiError } from '@/api/errors';
import { newId } from '@/features/child-mode/lib/hold';
import { keys } from '@/queries/keys';

import {
  Bob,
  KidBody,
  KidButton,
  KidDisplay,
  KidHome,
  KidLock,
  KidScreen,
  KidTextButton,
  KidTile,
  KidTitle,
  usePx,
} from '@/features/child-mode/components/kit';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const hat = require('../../../../assets/images/kid/games/hat.png') as ImageSource;

const games: { label: string; blurb: string; href: Href; art: ImageSource; bg: string }[] = [
  { label: 'Quiz', blurb: 'Tap the right answer', href: '/child/quiz', art: sprite.story, bg: '#FFF3D9' },
  { label: 'Guess the picture', blurb: 'Pick the right name', href: '/child/guess', art: sprite.apple, bg: '#FDE8E2' },
  { label: 'Spelling', blurb: 'Join the letters', href: '/child/spell', art: hat, bg: '#E7F3E4' },
  { label: 'Draw / Trace', blurb: 'Follow the line', href: '/child/trace', art: sprite.star, bg: '#E7F0FA' },
];

export function GameHome() {
  const px = usePx();
  const router = useRouter();
  return (
    <KidScreen left={<KidHome to="/child" />} center={<KidTitle>Games</KidTitle>} right={<KidLock />} scroll start>
      <KidBody>Pick one to play.</KidBody>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), marginTop: px(16) }}>
        {games.map((game) => (
          <KidTile
            key={game.label}
            label={game.label}
            onPress={() => router.push(game.href)}
            style={{ width: '47%', flexGrow: 1, height: px(188), paddingHorizontal: px(8) }}>
            <View
              style={{
                width: px(96),
                height: px(96),
                borderRadius: px(48),
                backgroundColor: game.bg,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Image source={game.art} style={{ width: px(72), height: px(72) }} contentFit="contain" />
            </View>
            <Text
              style={{
                marginTop: px(8),
                fontFamily: fontFamily.nunito,
                fontWeight: '800',
                fontSize: px(18),
                color: '#2E2925',
                textAlign: 'center',
              }}>
              {game.label}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.nunito,
                fontWeight: '700',
                fontSize: px(13),
                color: '#867B70',
                textAlign: 'center',
              }}>
              {game.blurb}
            </Text>
          </KidTile>
        ))}
      </View>
    </KidScreen>
  );
}

export function RoundMark({ label }: { label: string }) {
  const px = usePx();
  return (
    <Text
      style={{
        alignSelf: 'flex-start',
        fontFamily: fontFamily.nunito,
        fontWeight: '800',
        fontSize: px(13),
        letterSpacing: 1.1,
        color: '#E2572F',
      }}>
      {label}
    </Text>
  );
}

export function useGameReward(done: boolean, gameKey: string) {
  const session = useSession();
  const client = useQueryClient();
  const childId = session.activeChild?.id ?? 0;
  const [coins, setCoins] = useState(0);
  useEffect(() => {
    if (!done || childId <= 0) return;
    let live = true;
    void submitMini({ child_id: childId, game_key: gameKey, won: true })
      .then((result) => {
        if (!live) return;
        setCoins(result.coins_earned ?? 0);
        void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      })
      .catch(() => {
        if (live) setCoins(0);
      });
    return () => {
      live = false;
    };
  }, [childId, client, done, gameKey]);
  return coins;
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
  const px = usePx();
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

export function usePayHint(gameKey: string) {
  const session = useSession();
  const client = useQueryClient();
  const childId = session.activeChild?.id ?? 0;
  const refs = useRef<Record<string, string>>({});
  async function pay(slot: string) {
    if (childId <= 0) return false;
    const ref = refs.current[slot] ?? newId();
    refs.current[slot] = ref;
    try {
      await spendHint({ child_id: childId, game_key: gameKey, ref_id: ref });
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      return true;
    } catch (caught) {
      speak(caught instanceof ApiError && caught.code === 'not_enough_coins' ? 'You need a coin for a hint.' : 'Try again');
      return false;
    }
  }
  function reset() {
    refs.current = {};
  }
  return { pay, reset };
}

export function HintButton({
  used,
  onPress,
  coins = true,
}: {
  used: boolean;
  onPress: () => void;
  coins?: boolean;
}) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={used ? 'Hint used' : coins ? 'Hint, costs 1 coin' : 'Hint'}
      disabled={used}
      onPress={onPress}
      style={{
        alignSelf: 'center',
        marginTop: px(8),
        height: px(48),
        paddingHorizontal: px(16),
        borderRadius: px(24),
        backgroundColor: '#FFFDF8',
        flexDirection: 'row',
        alignItems: 'center',
        gap: px(8),
        opacity: used ? 0.55 : 1,
      }}>
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#E2572F' }}>
        {used ? 'Hint used' : 'Hint'}
      </Text>
      {used || !coins ? null : (
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#C45A1A' }}>1 coin</Text>
      )}
    </Pressable>
  );
}

export function GameDone({
  line,
  gameKey,
  points = 0,
  onAgain,
}: {
  line: string;
  gameKey: string;
  points?: number;
  onAgain: () => void;
}) {
  const px = usePx();
  const router = useRouter();
  const reduced = useReducedMotion();
  const coins = useGameReward(true, gameKey);
  const jump = useSharedValue(0);
  useEffect(() => {
    speak('You did it!');
    if (!reduced) {
      jump.value = withSequence(
        withTiming(-16, { duration: 220 }),
        withTiming(0, { duration: 240 }),
        withTiming(-8, { duration: 160 }),
        withTiming(0, { duration: 180 }),
      );
    }
    return () => stopSpeaking();
  }, [jump, reduced]);
  const pip = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }] }));
  return (
    <KidScreen
      bg="play"
      left={<KidHome to="/child/game" />}
      right={<KidLock />}
      foot={
        <>
          <KidButton label="Play again" onPress={onAgain} />
          <KidTextButton label="More games" onPress={() => router.replace('/child/game' as Href)} />
        </>
      }>
      <Animated.View style={pip}>
        <Bob>
          <Image source={sprite.jump} style={{ width: px(180), height: px(180) }} contentFit="contain" />
        </Bob>
      </Animated.View>
      <KidDisplay size={40}>You did it!</KidDisplay>
      <KidBody>{line}</KidBody>
      <View
        style={{
          marginTop: px(8),
          minHeight: px(48),
          paddingHorizontal: px(16),
          borderRadius: px(24),
          backgroundColor: '#FFFFFF',
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(8),
        }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: '#5946B8' }}>
          {`${points} ${points === 1 ? 'point' : 'points'}`}
        </Text>
        {coins > 0 ? (
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: '#C45A1A' }}>{`+${coins} coins`}</Text>
        ) : null}
      </View>
    </KidScreen>
  );
}

export function ShakeBox({ token, style, children }: { token: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const shift = useSharedValue(0);
  useEffect(() => {
    if (token === 0) return;
    shift.value = withSequence(
      withTiming(-8, { duration: 55 }),
      withTiming(8, { duration: 55 }),
      withTiming(-5, { duration: 55 }),
      withTiming(0, { duration: 55 }),
    );
  }, [shift, token]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

export function mixOrder<T>(items: T[], seed: number): T[] {
  const copy = items.slice();
  let state = (seed + 1) >>> 0;
  for (let index = copy.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swapAt = state % (index + 1);
    const current = copy[index];
    copy[index] = copy[swapAt] as T;
    copy[swapAt] = current as T;
  }
  return copy;
}
