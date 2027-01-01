import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/optimized/games/item-apple.webp');

function Apples({ count, size = 22 }: { count: number; size?: number }) {
  return (
    <View accessible accessibilityLabel={`${count} apples`} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3, maxWidth: 110, minHeight: 28 }}>
      {Array.from({ length: Math.max(0, count) }, (_, i) => (
        <Image key={i} source={appleArt} style={{ width: size, height: size }} contentFit="contain" />
      ))}
    </View>
  );
}

export function BalanceBoard({ left, right, solved }: { left: number; right: number; solved: boolean }) {
  const heavyLeft = left > right;
  const need = Math.abs(right - left);
  const shownLeft = solved && !heavyLeft ? left + need : left;
  const shownRight = solved && heavyLeft ? right + need : right;
  const tilt = solved || left === right ? 0 : heavyLeft ? -10 : 10;
  const [rotate] = useState(() => new Animated.Value(tilt));

  useEffect(() => {
    Animated.timing(rotate, { toValue: tilt, duration: 420, useNativeDriver: true }).start();
  }, [rotate, tilt]);

  const spin = rotate.interpolate({ inputRange: [-12, 12], outputRange: ['-12deg', '12deg'] });

  return (
    <View
      style={{
        marginTop: 14,
        alignSelf: 'center',
        backgroundColor: 'rgba(255, 252, 244, 0.88)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#E8D7B8',
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}>
      <Animated.View style={{ transform: [{ rotate: spin }] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 10 }}>
          <View style={{ alignItems: 'center' }}>
            <Apples count={shownLeft} />
            <View style={{ width: 108, height: 10, borderRadius: 5, backgroundColor: '#C4A574', marginTop: 8 }} />
          </View>
          <View style={{ width: 14, height: 40, backgroundColor: '#A78455', borderRadius: 4 }} />
          <View style={{ alignItems: 'center' }}>
            <Apples count={shownRight} />
            <View style={{ width: 108, height: 10, borderRadius: 5, backgroundColor: '#C4A574', marginTop: 8 }} />
          </View>
        </View>
      </Animated.View>
      <View style={{ alignSelf: 'center', width: 18, height: 28, backgroundColor: '#8A6A3B', marginTop: 2, borderRadius: 3 }} />
      {solved ? (
        <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2, textAlign: 'center', marginTop: 6 }}>Both sides match!</Text>
      ) : null}
    </View>
  );
}
