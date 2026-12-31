import { Image } from 'expo-image';
import { View } from 'react-native';

import type { MathsScene } from '@/features/games/lib/maths-games';
import { gamesStarArt } from '@/features/games/lib/art';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/images/games/item-apple.png');
const pearArt = require('../../../../assets/images/games/item-pear.png');
const bananaArt = require('../../../../assets/images/games/item-banana.png');
const orangeArt = require('../../../../assets/images/games/item-orange.png');
const milkArt = require('../../../../assets/images/games/item-milk.png');
const flowerArt = require('../../../../assets/images/games/item-flower.png');
const hatArt = require('../../../../assets/images/games/item-hat.png');
const ballArt = require('../../../../assets/images/games/item-ball.png');

const SHOP_ART: Record<string, typeof appleArt> = {
  apple: appleArt,
  pear: pearArt,
  banana: bananaArt,
  orange: orangeArt,
  milk: milkArt,
  flower: flowerArt,
  hat: hatArt,
  ball: ballArt,
};

function Stage({ children }: { children: React.ReactNode }) {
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
        maxWidth: '100%',
      }}>
      {children}
    </View>
  );
}

function Apples({ count, size = 28 }: { count: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, maxWidth: 160 }}>
      {Array.from({ length: Math.max(0, count) }, (_, i) => (
        <Image key={i} source={appleArt} style={{ width: size, height: size }} contentFit="contain" />
      ))}
    </View>
  );
}

function Bowl({ count }: { count: number }) {
  return (
    <View style={{ alignItems: 'center', width: 132 }}>
      <View
        style={{
          width: 124,
          minHeight: 80,
          borderRadius: 62,
          backgroundColor: '#F4E6D0',
          borderWidth: 2,
          borderColor: '#E2C9A4',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 10,
        }}>
        <Apples count={count} />
      </View>
    </View>
  );
}

function Stone({ value, empty, large }: { value?: number | null; empty?: boolean; large?: boolean }) {
  const size = large ? 56 : 48;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: empty ? '#F7F3EA' : '#E8D3B0',
        borderWidth: empty ? 2 : 0,
        borderColor: '#E2A23B',
        borderStyle: empty ? 'dashed' : 'solid',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ ...geist('700'), fontSize: large ? 26 : 22, color: parent.color.ink }}>{empty ? '?' : value}</Text>
    </View>
  );
}

/** Picture for a Maths wave question, matching the catalog tile idea. */
export function MathsSceneView({ scene }: { scene: MathsScene }) {
  if (scene.kind === 'bowls') {
    return (
      <Stage>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Bowl count={scene.left} />
          <Bowl count={scene.right} />
        </View>
      </Stage>
    );
  }
  if (scene.kind === 'stones') {
    return (
      <Stage>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
          {scene.apples ? (
            <>
              <View style={{ alignItems: 'center', minWidth: 88 }}>
                <Apples count={scene.left} size={28} />
              </View>
              <View style={{ alignItems: 'center', minWidth: 88 }}>
                <Apples count={scene.right} size={28} />
              </View>
            </>
          ) : (
            <>
              <Stone value={scene.left} large />
              <Stone value={scene.right} large />
            </>
          )}
        </View>
      </Stage>
    );
  }
  if (scene.kind === 'missing') {
    return (
      <Stage>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          {scene.line.map((value, index) => (
            <Stone key={index} value={value} empty={value == null} large />
          ))}
        </View>
      </Stage>
    );
  }
  if (scene.kind === 'hop') {
    return (
      <Stage>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          {scene.stones.map((n) => (
            <Stone key={n} value={n === scene.land ? null : n} empty={n === scene.land} />
          ))}
        </View>
      </Stage>
    );
  }
  if (scene.kind === 'picnic') {
    return (
      <Stage>
        <Apples count={scene.count} size={32} />
      </Stage>
    );
  }
  if (scene.kind === 'share') {
    return (
      <Stage>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Apples count={scene.total} size={28} />
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2 }}>{scene.friends} friends</Text>
        </View>
      </Stage>
    );
  }
  if (scene.kind === 'balance') {
    return (
      <Stage>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 12 }}>
          <View style={{ alignItems: 'center' }}>
            <Apples count={scene.left} />
            <View style={{ width: 100, height: 10, borderRadius: 5, backgroundColor: '#C4A574', marginTop: 8 }} />
          </View>
          <View style={{ width: 16, height: 36, backgroundColor: '#A78455', borderRadius: 4 }} />
          <View style={{ alignItems: 'center' }}>
            <Apples count={scene.right} />
            <View style={{ width: 100, height: 10, borderRadius: 5, backgroundColor: '#C4A574', marginTop: 8 }} />
          </View>
        </View>
      </Stage>
    );
  }
  const shopArt = scene.art ?? SHOP_ART[scene.item ?? 'pear'] ?? pearArt;
  return (
    <Stage>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Image source={shopArt} style={{ width: 64, height: 64 }} contentFit="contain" />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {Array.from({ length: scene.price }, (_, i) => (
            <Image key={i} source={gamesStarArt} style={{ width: 22, height: 22 }} contentFit="contain" />
          ))}
        </View>
      </View>
    </Stage>
  );
}
