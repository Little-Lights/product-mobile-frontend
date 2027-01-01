import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

const appleArt = require('../../../../assets/optimized/games/item-apple.webp');

function BowlApples({ count }: { count: number }) {
  const size = count > 8 ? 16 : count > 6 ? 18 : 22;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3, maxWidth: 108, minHeight: 44 }}>
      {Array.from({ length: Math.max(0, count) }, (_, i) => (
        <Image key={i} source={appleArt} style={{ width: size, height: size }} contentFit="contain" />
      ))}
    </View>
  );
}

function PaintedBowl({
  count,
  highlight,
  dim,
  onPress,
  label,
}: {
  count: number;
  highlight: boolean;
  dim: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 132,
        alignItems: 'center',
        opacity: dim ? 0.55 : 1,
      }}>
      <View
        style={{
          width: 128,
          minHeight: 108,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderBottomLeftRadius: 70,
          borderBottomRightRadius: 70,
          backgroundColor: highlight ? '#FFF1C4' : '#F3E0C4',
          borderWidth: highlight ? 4 : 3,
          borderColor: highlight ? '#E2A23B' : '#C4922A',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 16,
          paddingBottom: 18,
          paddingHorizontal: 10,
          shadowColor: highlight ? '#E2A23B' : '#8A6230',
          shadowOpacity: highlight ? 0.45 : 0.18,
          shadowRadius: highlight ? 12 : 6,
          shadowOffset: { width: 0, height: 4 },
        }}>
        <View
          style={{
            position: 'absolute',
            top: 8,
            width: 112,
            height: 18,
            borderRadius: 10,
            backgroundColor: '#E8C9A0',
          }}
        />
        <BowlApples count={count} />
      </View>
      <View
        style={{
          marginTop: -8,
          width: 78,
          height: 12,
          borderRadius: 8,
          backgroundColor: '#B78445',
        }}
      />
    </Pressable>
  );
}

/** Two painted bowls are the answers. The child taps a bowl, never a Left/Right label. */
export function BowlBoard({
  left,
  right,
  hintOn,
  answerId,
  pickedId,
  solved,
  tryAgain,
  paused,
  onPick,
}: {
  left: number;
  right: number;
  hintOn: boolean;
  answerId: string;
  pickedId: string | null;
  solved: boolean;
  tryAgain: boolean;
  paused: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <View
      style={{
        marginTop: 14,
        alignSelf: 'center',
        backgroundColor: 'rgba(255, 252, 244, 0.88)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#E8D7B8',
        paddingHorizontal: 6,
        paddingVertical: 14,
        maxWidth: '100%',
      }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
        {(['left', 'right'] as const).map((side) => {
          const highlight = (hintOn && answerId === side) || (solved && pickedId === side);
          const dim = pickedId === side && tryAgain && !solved;
          return (
            <PaintedBowl
              key={side}
              count={side === 'left' ? left : right}
              highlight={highlight}
              dim={dim}
              label={`${side} bowl, ${side === 'left' ? left : right} apples`}
              onPress={() => {
                if (paused || solved) return;
                onPick(side);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
