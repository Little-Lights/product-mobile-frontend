import { Image } from 'expo-image';
import { View } from 'react-native';

import { gamesStarArt } from '@/features/games/lib/art';
import type { MathsScene } from '@/features/games/lib/maths-games';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const SHOP_ART: Record<string, number> = {
  apple: require('../../../../assets/optimized/games/item-apple.webp'),
  pear: require('../../../../assets/optimized/games/item-pear.webp'),
  carrot: require('../../../../assets/optimized/games/item-carrot.webp'),
  milk: require('../../../../assets/optimized/games/item-milk.webp'),
  ball: require('../../../../assets/optimized/games/item-ball.webp'),
  hat: require('../../../../assets/optimized/games/item-hat.webp'),
  flower: require('../../../../assets/optimized/games/item-flower.webp'),
  book: require('../../../../assets/optimized/games/item-book.webp'),
  cup: require('../../../../assets/optimized/games/item-cup.webp'),
  car: require('../../../../assets/optimized/games/item-car.webp'),
};

function Stars({ count }: { count: number }) {
  return (
    <View accessible accessibilityLabel={`${count} stars`} style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 160 }}>
      {Array.from({ length: Math.max(0, count) }, (_, i) => (
        <Image key={i} source={gamesStarArt} style={{ width: 20, height: 20 }} contentFit="contain" />
      ))}
    </View>
  );
}

function ItemCard({ item, price }: { item: string; price?: number }) {
  const art = SHOP_ART[item] ?? SHOP_ART.apple;
  return (
    <View style={{ alignItems: 'center', width: 108 }}>
      <Image accessible accessibilityLabel={item} source={art} style={{ width: 64, height: 64 }} contentFit="contain" />
      <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink, marginTop: 4 }}>{item}</Text>
      {price != null ? <Stars count={price} /> : null}
    </View>
  );
}

export function ShopBoard({ scene }: { scene: Extract<MathsScene, { kind: 'shop' }> }) {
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
      {scene.mode === 'change' ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2 }}>You have</Text>
          <Stars count={scene.have ?? 0} />
          <ItemCard item={scene.item ?? 'ball'} price={scene.cost} />
        </View>
      ) : scene.mode === 'two' ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
          {(scene.items ?? []).map((row) => (
            <ItemCard key={`${row.item}-${row.price}`} item={row.item} price={row.price} />
          ))}
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <ItemCard item={scene.item ?? 'apple'} />
          <Stars count={scene.price} />
        </View>
      )}
    </View>
  );
}
