import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { MathsScene, PicnicTreat } from '@/features/games/lib/maths-games';
import { speak } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/images/games/item-apple.png');
const pearArt = require('../../../../assets/images/games/item-pear.png');
const berriesArt = require('../../../../assets/images/games/item-berries.png');
const carrotArt = require('../../../../assets/images/games/item-carrot.png');
const milkArt = require('../../../../assets/images/games/item-milk.png');
const pipArt = require('../../../../assets/images/games/item-fox.png');
const pandaArt = require('../../../../assets/images/games/panda-cheering.png');
const bunnyArt = require('../../../../assets/images/games/item-bunny.png');
const bearArt = require('../../../../assets/images/games/item-bear.png');

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const FRIENDS = [pipArt, pandaArt, bunnyArt, bearArt];
const TREAT_ART: Record<Exclude<PicnicTreat, 'sandwich'>, typeof appleArt> = {
  apple: appleArt,
  pear: pearArt,
  berries: berriesArt,
  carrot: carrotArt,
  milk: milkArt,
};

function Sandwich({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.86, height: size * 0.22, borderRadius: 8, backgroundColor: '#E8C07A' }} />
      <View style={{ width: size * 0.78, height: size * 0.16, borderRadius: 6, backgroundColor: '#7BA35A', marginTop: 1 }} />
      <View style={{ width: size * 0.8, height: size * 0.14, borderRadius: 6, backgroundColor: '#E25B3A', marginTop: 1 }} />
      <View style={{ width: size * 0.86, height: size * 0.22, borderRadius: 8, backgroundColor: '#D7A15A', marginTop: 1 }} />
    </View>
  );
}

function Treat({ treat, size }: { treat: PicnicTreat; size: number }) {
  if (treat === 'sandwich') return <Sandwich size={size} />;
  return <Image source={TREAT_ART[treat]} style={{ width: size, height: size }} contentFit="contain" />;
}

function TreatRow({
  treat,
  count,
  fadedFrom,
  tapCount,
  paused,
}: {
  treat: PicnicTreat;
  count: number;
  fadedFrom?: number;
  tapCount?: boolean;
  paused?: boolean;
}) {
  const [counted, setCounted] = useState(0);
  const size = count > 8 ? 26 : 32;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 280 }}>
      {Array.from({ length: count }, (_, i) => {
        const faded = fadedFrom != null && i >= fadedFrom;
        const done = tapCount && i < counted;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel="Picnic treat"
            onPress={() => {
              if (!tapCount || paused || faded || i !== counted) return;
              const next = counted + 1;
              setCounted(next);
              speak(WORDS[next] ?? String(next), { force: true });
            }}
            style={{ alignItems: 'center', opacity: faded ? 0.35 : 1 }}>
            {done ? (
              <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.ink }}>{i + 1}</Text>
            ) : (
              <View style={{ height: 14 }} />
            )}
            <View
              style={{
                borderRadius: 16,
                borderWidth: faded || (tapCount && i === counted) ? 2 : 0,
                borderColor: '#E2A23B',
                borderStyle: 'dashed',
                padding: 2,
              }}>
              <Treat treat={treat} size={size} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Plate({ treat, count, label }: { treat: PicnicTreat; count: number; label: string }) {
  return (
    <View style={{ alignItems: 'center', width: 132 }}>
      <View
        style={{
          width: 120,
          minHeight: 88,
          borderRadius: 60,
          backgroundColor: '#FFF8EC',
          borderWidth: 3,
          borderColor: '#E2C9A4',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 8,
        }}>
        <TreatRow treat={treat} count={count} />
      </View>
      <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginTop: 6 }}>{label}</Text>
    </View>
  );
}

export function PicnicBoard({
  scene,
  paused,
}: {
  scene: Extract<MathsScene, { kind: 'picnic' }>;
  paused: boolean;
}) {
  return (
    <View
      style={{
        marginTop: 14,
        alignSelf: 'center',
        backgroundColor: '#F6D7A8',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#E0B57A',
        paddingHorizontal: 12,
        paddingVertical: 14,
        maxWidth: '100%',
        minWidth: 260,
      }}>
      <View
        style={{
          backgroundColor: '#F3C98A',
          borderRadius: 18,
          padding: 10,
          borderWidth: 2,
          borderColor: '#E8B86A',
        }}>
        {scene.mode === 'count' ? <TreatRow treat={scene.treat} count={scene.count} tapCount paused={paused} /> : null}
        {scene.mode === 'add' ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
            <Plate treat={scene.treat} count={scene.a ?? 0} label="Pip" />
            <Plate treat={scene.treat} count={scene.b ?? 0} label="Panda" />
          </View>
        ) : null}
        {scene.mode === 'take' ? (
          <TreatRow treat={scene.treat} count={scene.count} fadedFrom={scene.count - (scene.eaten ?? 0)} tapCount paused={paused} />
        ) : null}
        {scene.mode === 'share' ? (
          <View style={{ alignItems: 'center', gap: 10 }}>
            <TreatRow treat={scene.treat} count={scene.count} tapCount paused={paused} />
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {Array.from({ length: scene.friends ?? 2 }, (_, i) => (
                <View
                  key={i}
                  style={{
                    width: 64,
                    height: 70,
                    borderRadius: 16,
                    backgroundColor: '#FFF8EC',
                    borderWidth: 1,
                    borderColor: '#E2C9A4',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Image source={FRIENDS[i % FRIENDS.length]} style={{ width: 32, height: 32 }} contentFit="contain" />
                  <Text style={{ ...geist('700'), fontSize: 18, color: '#C4922A' }}>?</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
