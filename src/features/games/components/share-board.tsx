import { Treat } from './picnic-board';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { PicnicTreat } from '@/features/games/lib/maths-games';
import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const pipArt = require('../../../../assets/optimized/games/item-fox.webp');
const pandaArt = require('../../../../assets/optimized/games/panda-cheering.webp');
const bunnyArt = require('../../../../assets/optimized/games/item-bunny.webp');
const bearArt = require('../../../../assets/optimized/games/item-bear.webp');

const FRIENDS = [pipArt, pandaArt, bunnyArt, bearArt];
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

export function ShareBoard({
  total,
  friends,
  treat,
  paused,
}: {
  total: number;
  friends: number;
  treat: PicnicTreat;
  paused: boolean;
}) {
  const [counted, setCounted] = useState(0);
  const size = total > 12 ? 22 : 26;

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
        paddingVertical: 12,
        maxWidth: '100%',
      }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 280 }}>
        {Array.from({ length: total }, (_, i) => {
          const done = i < counted;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Share ${treat} ${i + 1}`}
              onPress={() => {
                if (paused || i !== counted) return;
                const next = counted + 1;
                setCounted(next);
                speak(WORDS[next] ?? String(next));
              }}
              style={{ alignItems: 'center' }}>
              {done ? <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.ink }}>{i + 1}</Text> : <View style={{ height: 14 }} />}
              <View style={{ opacity: done ? .18 : 1 }}><Treat treat={treat} size={size} /></View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {Array.from({ length: friends }, (_, i) => (
          <View key={i} style={{ alignItems: 'center', width: 64 }}>
            <Image accessible accessibilityLabel={`Friend ${i + 1}`} source={FRIENDS[i % FRIENDS.length]} style={{ width: 36, height: 36 }} contentFit="contain" />
            <View
              style={{
                width: 60,
                minHeight: 36,
                marginTop: 4,
                borderTopLeftRadius: 12,
                borderTopRightRadius: 12,
                borderBottomLeftRadius: 28,
                borderBottomRightRadius: 28,
                backgroundColor: '#F3E0C4',
                borderWidth: 2,
                borderColor: '#C4922A',
                flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
              }}>
              {Array.from({ length: Math.floor((counted + friends - 1 - i) / friends) }, (_, n) =>
                <Treat key={n} treat={treat} size={16} />)}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
