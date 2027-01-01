import { Image, ImageBackground } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { gamesStarArt } from '@/features/games/lib/art';
import { COUNT_STOPS, COUNT_WITH_PIP_SLUG } from '@/features/games/lib/count-with-pip-stops';
import { localCountPath, readCountProgress } from '@/features/games/lib/count-progress';
import { DAILY_STAR_CAP, readLocalStarsToday } from '@/features/games/lib/local-stars';
import { topicBackground } from '@/features/games/lib/topic-bg';
import type { GameFrameFocus } from '@/features/games/screens/game-frame';
import { useSession } from '@/providers/session-provider';
import { useGamePath, useStarsToday } from '@/queries/use-games';
import { speak, stopSpeaking } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

const appleArt = require('../../../../assets/optimized/games/item-apple.webp');
const pipPointing = require('../../../../assets/optimized/games/pip-pointing.webp');

export function ApplePathScreen({
  focus,
  onPickStop,
  glowStop,
}: {
  focus?: GameFrameFocus;
  onPickStop?: (stop: number) => void;
  glowStop?: number;
}) {
  const locked = focus?.locked === true;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const path = useGamePath(childId, COUNT_WITH_PIP_SLUG);
  const stars = useStarsToday(childId);
  const [localEarned, setLocalEarned] = useState(0);
  const [localStops, setLocalStops] = useState<
    { index: number; title: string; state: 'done' | 'current' | 'next' | 'later' }[] | null
  >(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const stopY = useRef<Record<number, number>>({});

  useEffect(() => {
    void readLocalStarsToday(childId).then((row) => setLocalEarned(row.earned));
    void readCountProgress(childId).then((progress) => setLocalStops(localCountPath(progress).stops));
    speak("Pip's Apple Path. Tap the apple that is open.");
    return () => stopSpeaking();
  }, [childId]);

  const earned = stars.data?.earned ?? localEarned;
  const starCap = stars.data?.cap ?? DAILY_STAR_CAP;
  const stops =
    path.data?.stops ??
    localStops ??
    COUNT_STOPS.map((stop) => ({
      index: stop.index,
      title: stop.title,
      state: (stop.index === 1 ? 'current' : 'later') as 'done' | 'current' | 'next' | 'later',
    }));
  const currentStop = stops.find((stop) => stop.state === 'current')?.index ?? 1;
  const focusStop = glowStop && glowStop > 0 ? glowStop : currentStop;

  useEffect(() => {
    const y = stopY.current[focusStop];
    if (y == null) return;
    const timer = setTimeout(() => {
      scroller.current?.scrollTo({ y: Math.max(0, y - 80), animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [focusStop, stops.length]);

  const openStop = (index: number, state: string) => {
    if (state !== 'done' && state !== 'current') return;
    if (onPickStop) {
      onPickStop(index);
      return;
    }
    router.push({ pathname: '/learn/play/[slug]', params: { slug: COUNT_WITH_PIP_SLUG, stop: String(index) } } as unknown as Href);
  };

  const leave = () => {
    stopSpeaking();
    if (router.canGoBack()) router.back();
    else router.replace('/learn');
  };

  return (
    <ImageBackground source={topicBackground('picture-world')} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }} contentFit="cover">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        {locked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grown-up"
            onPress={() => focus?.onGrownUp()}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock-outline" size={20} color="rgba(60,50,40,0.55)" />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Games"
            onPress={leave}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
            <Icon name="home" size={22} color={parent.color.ink} />
          </Pressable>
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: '#FFF6DF',
            borderRadius: 22,
            paddingHorizontal: 14,
            height: 42,
            borderWidth: 1,
            borderColor: '#F1D79A',
          }}>
          <Image source={gamesStarArt} style={{ width: 22, height: 22 }} contentFit="contain" />
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{earned} of {starCap} today</Text>
        </View>
      </View>

      <View style={{ alignSelf: 'center', marginTop: 12, backgroundColor: 'rgba(255,253,248,0.94)', borderRadius: 24, paddingHorizontal: 22, paddingVertical: 10 }}>
        <Text style={{ ...geist('700'), fontSize: 24, color: parent.color.ink }}>Pip&apos;s Apple Path</Text>
      </View>

      <ScrollView ref={scroller} contentContainerStyle={{ paddingVertical: 18, paddingHorizontal: 24, gap: 10 }}>
        {[...stops].reverse().map((stop, i) => {
          const playable = stop.state === 'done' || stop.state === 'current';
          const glowing = stop.index === glowStop;
          const align = i % 2 === 0 ? 'flex-end' : 'flex-start';
          return (
            <View
              key={stop.index}
              onLayout={(event) => {
                stopY.current[stop.index] = event.nativeEvent.layout.y;
                if (stop.index === focusStop) {
                  scroller.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - 80), animated: false });
                }
              }}
              style={{ alignItems: align, paddingHorizontal: 18 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Stop ${stop.index}, ${stop.title}${stop.state === 'current' ? ', now' : ''}`}
                disabled={!playable}
                onPress={() => openStop(stop.index, stop.state)}
                style={{
                  width: stop.state === 'current' ? 92 : 72,
                  height: stop.state === 'current' ? 92 : 72,
                  borderRadius: 46,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: playable ? 1 : 0.55,
                  borderWidth: glowing || stop.state === 'current' ? 4 : 2,
                  borderColor: glowing ? '#E2A23B' : stop.state === 'current' ? '#F5C66B' : '#E8D7B8',
                  backgroundColor: glowing ? '#FFF1C9' : '#FFFDF8',
                  ...shadow('e1'),
                }}>
                {stop.state === 'current' ? (
                  <Image source={pipPointing} style={{ width: 54, height: 64 }} contentFit="contain" />
                ) : stop.state === 'done' ? (
                  <Image source={appleArt} style={{ width: 40, height: 40 }} contentFit="contain" />
                ) : (
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E7E1D6' }} />
                )}
                <View
                  style={{
                    position: 'absolute',
                    right: -4,
                    bottom: -4,
                    minWidth: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: stop.state === 'current' ? '#C4922A' : stop.state === 'done' ? '#2E6B3A' : '#8A8276',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 5,
                  }}>
                  <Text style={{ ...geist('700'), fontSize: 11, color: '#FFFFFF' }}>{stop.index}</Text>
                </View>
              </Pressable>
              <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.ink, marginTop: 4, maxWidth: 120, textAlign: 'center' }}>
                {stop.title}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </ImageBackground>
  );
}
