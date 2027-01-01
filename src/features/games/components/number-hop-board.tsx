import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';

import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const pipArt = require('../../../../assets/optimized/games/pip-pointing.webp');
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

const GAP = 4;
const PIP = 52;

export function NumberHopBoard({
  start,
  hop,
  land,
  stones,
  hopNow,
  paused,
  hintOn,
  onHopDone,
}: {
  start: number;
  hop: number;
  land: number;
  stones: number[];
  hopNow: boolean;
  paused: boolean;
  hintOn: boolean;
  onHopDone: () => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const stone = Math.min(44, Math.floor((windowWidth - 68 - GAP * (stones.length - 1)) / stones.length));
  const startIndex = Math.max(0, stones.indexOf(start));
  const landIndex = Math.max(0, stones.indexOf(land));
  const [pipIndex, setPipIndex] = useState(startIndex);
  const [x] = useState(() => new Animated.Value(startIndex * (stone + GAP)));
  const [y] = useState(() => new Animated.Value(0));
  const [scaleX] = useState(() => new Animated.Value(1));
  const [scaleY] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!hopNow || paused) return;
    const dir = hop >= 0 ? 1 : -1;
    const path: number[] = [];
    for (let n = start + dir; dir > 0 ? n <= land : n >= land; n += dir) path.push(n);
    let cancelled = false;
    const hopOnce = (to: number) =>
      new Promise<void>((resolve) => {
        Animated.parallel([
          Animated.timing(x, { toValue: to * (stone + GAP), duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(y, { toValue: -28, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(y, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(scaleX, { toValue: 1.12, duration: 140, useNativeDriver: true }),
            Animated.timing(scaleX, { toValue: 0.92, duration: 80, useNativeDriver: true }),
            Animated.timing(scaleX, { toValue: 1, duration: 80, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(scaleY, { toValue: 0.88, duration: 140, useNativeDriver: true }),
            Animated.timing(scaleY, { toValue: 1.12, duration: 80, useNativeDriver: true }),
            Animated.timing(scaleY, { toValue: 1, duration: 80, useNativeDriver: true }),
          ]),
        ]).start(() => resolve());
      });
    const run = async () => {
      for (const value of path) {
        if (cancelled) return;
        const to = stones.indexOf(value);
        if (to < 0) continue;
        await hopOnce(to);
        if (cancelled) return;
        setPipIndex(to);
        speak(WORDS[value] ?? String(value));
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
      if (!cancelled) onHopDone();
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [hopNow, paused, hop, start, land, stones, onHopDone, stone, scaleX, scaleY, x, y]);

  const width = stones.length * stone + (stones.length - 1) * GAP;
  const step = hop > 0 ? '→' : '←';

  return (
    <View
      style={{
        marginTop: 14,
        alignSelf: 'center',
        backgroundColor: 'rgba(255, 252, 244, 0.88)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#E8D7B8',
        paddingHorizontal: 12,
        paddingTop: 36,
        paddingBottom: 16,
        maxWidth: '100%',
      }}>
      <View style={{ width, height: 112, alignSelf: 'center' }}>
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: (stone - PIP) / 2,
            width: PIP,
            height: PIP,
            zIndex: 2,
            transform: [{ translateX: x }, { translateY: y }, { scaleX }, { scaleY }],
          }}>
          <Image accessible accessibilityLabel={`Pip at ${stones[pipIndex]}`} source={pipArt} style={{ width: PIP, height: PIP }} contentFit="contain" />
        </Animated.View>
        <View style={{ position: 'absolute', top: 48, left: 0, right: 0, flexDirection: 'row', gap: GAP }}>
          {stones.map((value, index) => {
            const isStart = value === start;
            const isLand = value === land;
            const showMark = isLand && !hopNow;
            return (
              <View key={value} style={{ width: stone, alignItems: 'center' }}>
                {((hop > 0 && index > startIndex && index <= landIndex) || (hop < 0 && index < startIndex && index >= landIndex)) && index !== pipIndex ? (
                  <Text style={{ ...geist('700'), fontSize: 11, color: '#C4922A', marginBottom: 2 }}>{step}</Text>
                ) : (
                  <View style={{ height: 15 }} />
                )}
                <View
                  style={{
                    width: stone,
                    height: stone,
                    borderRadius: 22,
                    backgroundColor: isStart ? '#F5C66B' : showMark ? '#FFF1C4' : '#E8D3B0',
                    borderWidth: showMark || (hintOn && isLand) ? 3 : 0,
                    borderColor: '#E2A23B',
                    borderStyle: showMark ? 'dashed' : 'solid',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>{showMark ? '?' : value}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
