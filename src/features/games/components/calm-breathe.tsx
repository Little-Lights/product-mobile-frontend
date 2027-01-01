import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { calmBackground, pandaCalmArt } from '@/features/games/lib/topic-bg';
import { Text } from '@/features/games/components/game-text';
import { geist } from '@/theme/tokens';

/** Soft breathing circle. No stars, and Hand to Rick stays locked. */
export function CalmBreathe({ onDone }: { onDone: () => void }) {
  const [pulse] = useState(() => new Animated.Value(0.72));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 3200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.72, duration: 3200, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Image source={calmBackground} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 22, paddingVertical: 10 }}>
          <Text style={{ ...geist('700'), fontSize: 22, color: '#2C2416' }}>Stretch up with Panda</Text>
        </View>
        <Animated.View
          style={{
            marginTop: 28,
            width: 180,
            height: 180,
            borderRadius: 90,
            borderWidth: 3,
            borderColor: 'rgba(255,255,255,0.85)',
            backgroundColor: 'rgba(255,248,220,0.28)',
            transform: [{ scale: pulse }],
          }}
        />
        <Animated.View style={{ transform: [{ translateY: pulse.interpolate({ inputRange: [0.72, 1], outputRange: [0, -90] }) }] }}>
          <Image accessible accessibilityLabel="Panda stretching up and down" source={pandaCalmArt} style={{ width: 180, height: 180, marginTop: -40 }} contentFit="contain" />
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="▶  Resume"
          onPress={onDone}
          style={{ marginTop: 18, width: '100%', maxWidth: 320, height: 56, borderRadius: 28, backgroundColor: '#3E8E5A', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ ...geist('700'), fontSize: 18, color: '#FFFFFF' }}>▶  Resume</Text>
        </Pressable>
      </View>
    </View>
  );
}
