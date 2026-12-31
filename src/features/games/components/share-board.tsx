import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { PicnicTreat } from '@/features/games/lib/maths-games';
import { speak } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/images/games/item-apple.png');
const pearArt = require('../../../../assets/images/games/item-pear.png');
const berriesArt = require('../../../../assets/images/games/item-berries.png');
const carrotArt = require('../../../../assets/images/games/item-carrot.png');
const pipArt = require('../../../../assets/images/games/item-fox.png');
const pandaArt = require('../../../../assets/images/games/panda-cheering.png');
const bunnyArt = require('../../../../assets/images/games/item-bunny.png');
const bearArt = require('../../../../assets/images/games/item-bear.png');

const FRIENDS = [pipArt, pandaArt, bunnyArt, bearArt];
const TREAT_ART: Record<PicnicTreat, typeof appleArt | null> = {
  apple: appleArt,
  pear: pearArt,
  berries: berriesArt,
  carrot: carrotArt,
  sandwich: null,
  milk: null,
};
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
  const art = TREAT_ART[treat] ?? appleArt;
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
              accessibilityLabel="Treat"
              onPress={() => {
                if (paused || i !== counted) return;
                const next = counted + 1;
                setCounted(next);
                speak(WORDS[next] ?? String(next), { force: true });
              }}
              style={{ alignItems: 'center' }}>
              {done ? <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.ink }}>{i + 1}</Text> : <View style={{ height: 14 }} />}
              <Image source={art} style={{ width: size, height: size }} contentFit="contain" />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {Array.from({ length: friends }, (_, i) => (
          <View key={i} style={{ alignItems: 'center', width: 64 }}>
            <Image source={FRIENDS[i % FRIENDS.length]} style={{ width: 36, height: 36 }} contentFit="contain" />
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
              }}
            />
          </View>
        ))}
      </View>
    </View>
  );
}
