import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/avatar';
import { Bob, KidButton, KidDisplay, KidScreen, useCalmMode, usePx } from '@/features/child-mode/components/kit';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function CoinsFly() {
  const params = useLocalSearchParams<{ earned?: string; self?: string; from?: string }>();
  const earned = Number(one(params.earned) ?? 0);
  const self = one(params.self) === '1';
  const from = one(params.from) ?? '';
  return (
    <KidScreen bg="warm" foot={<Yay self={self} earned={earned} />}>
      <FlyBody earned={earned} from={from} />
    </KidScreen>
  );
}

function Yay({ self, earned }: { self: boolean; earned: number }) {
  const [ready, setReady] = useState(earned <= 0);
  const router = useRouter();
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  if (!ready) return <View style={{ height: 88 }} />;
  return (
    <KidButton
      label="Yay!"
      onPress={() => router.replace(self ? { pathname: '/child/self' } : '/child/day')}
    />
  );
}

function FlyBody({ earned, from }: { earned: number; from: string }) {
  const px = usePx();
  const session = useSession();
  const who = firstWord(from) || firstWord(session.me?.profile.name) || 'a grown-up';
  const count = Math.min(Math.max(earned, 1), 6);
  return (
    <>
      <KidDisplay size={36}>Coins for your jar!</KidDisplay>
      <View
        style={{
          marginTop: px(16),
          height: px(52),
          borderRadius: px(26),
          backgroundColor: '#FFFFFF',
          paddingLeft: px(8),
          paddingRight: px(16),
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(8),
        }}>
        <Avatar name={who} size={px(36)} />
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: '#2E2925' }}>{`From ${who}`}</Text>
      </View>
      <View style={{ marginTop: px(28), width: px(200), height: px(230), alignItems: 'center' }}>
        {Array.from({ length: count }, (_, index) => (
          <Flying key={index} delay={index * 140} />
        ))}
        <Image source={sprite.jar} style={{ width: px(150), height: px(180), marginTop: px(20) }} contentFit="contain" />
        <Bob style={{ position: 'absolute', left: -px(48), bottom: 0, width: px(88), height: px(88) }}>
          <Image source={sprite.jump} style={{ width: px(88), height: px(88) }} contentFit="contain" />
        </Bob>
      </View>
    </>
  );
}

function Flying({ delay }: { delay: number }) {
  const px = usePx();
  const calm = useCalmMode();
  const reduced = useReducedMotion() || calm;
  const y = useSharedValue(reduced ? 80 : -10);
  const opacity = useSharedValue(reduced ? 0 : 1);
  useEffect(() => {
    if (reduced) return;
    y.value = withDelay(delay, withTiming(90, { duration: 700 }));
    opacity.value = withDelay(delay + 620, withTiming(0, { duration: 180 }));
  }, [delay, opacity, reduced, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: opacity.value }));
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, zIndex: 2 }, style]}>
      <Image source={sprite.coin} style={{ width: px(36), height: px(36) }} contentFit="contain" />
    </Animated.View>
  );
}
