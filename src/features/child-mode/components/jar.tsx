import { View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import Svg, { Line } from 'react-native-svg';

import { sprite } from '@/features/child-mode/lib/sprites';

/** Glass box inside jar.png, as a fraction of the drawing (v18 data.js JAR). */
const JAR = { bx: 0.17, bw: 0.66, by: 0.3, bh: 0.6 };

function scatter(index: number) {
  const value = Math.sin(index * 99.7 + 3.1) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Visual only: how full the jar looks. The child never sees a number.
 * With no goal picked there is nothing to fill towards, so the pile only grows.
 */
function jarFill(coins: number, cost: number) {
  const ratio = cost > 0 ? Math.min(1.08, coins / cost) : coins / (coins + 6);
  return ratio * 0.82;
}

export function CoinJar({
  width,
  coins,
  cost,
  goalArt,
  coinSize,
  tagSize,
}: {
  width: number;
  coins: number;
  cost: number;
  goalArt?: ImageSource;
  coinSize?: number;
  tagSize?: number;
}) {
  const height = Math.round((width * 4) / 3);
  const boxWidth = width * JAR.bw;
  const boxHeight = height * JAR.bh;
  const boxLeft = width * JAR.bx;
  const boxTop = height * JAR.by;
  const coin = coinSize ?? Math.round(width * 0.17);
  const fill = jarFill(coins, cost) * boxHeight;
  const rowHeight = coin * 0.42;
  const perRow = Math.max(3, Math.floor(boxWidth / (coin * 0.78)));
  const rows = fill < coin * 0.5 ? 0 : Math.max(1, Math.round((fill - coin) / rowHeight) + 1);
  const pieces: { left: number; top: number; spin: number }[] = [];
  let slot = 0;
  for (let row = 0; row < rows; row += 1) {
    const top = boxHeight - row * rowHeight - coin;
    const count = perRow - (row % 2);
    const offset = (boxWidth - count * (coin * 0.78)) / 2;
    for (let index = 0; index < count; index += 1) {
      pieces.push({
        left: offset + index * coin * 0.78 + (scatter(slot) * 6 - 3),
        top: top + scatter(slot + 3) * 4,
        spin: scatter(slot + 7) * 40 - 20,
      });
      slot += 1;
    }
  }
  const markTop = boxTop + boxHeight * 0.18;
  const tag = tagSize ?? 0;

  return (
    <View style={{ width, height }}>
      <Image source={sprite.jar} style={{ position: 'absolute', left: 0, top: 0, width, height }} contentFit="contain" />
      <View
        style={{
          position: 'absolute',
          left: boxLeft,
          top: boxTop,
          width: boxWidth,
          height: boxHeight,
          borderBottomLeftRadius: boxWidth * 0.3,
          borderBottomRightRadius: boxWidth * 0.3,
          overflow: 'hidden',
        }}>
        {pieces.map((piece, index) => (
          <Image
            key={index}
            source={sprite.coin}
            style={{
              position: 'absolute',
              left: piece.left,
              top: piece.top,
              width: coin,
              height: coin,
              transform: [{ rotate: `${Math.round(piece.spin)}deg` }],
            }}
            contentFit="contain"
          />
        ))}
      </View>
      <Image
        source={sprite.jar}
        style={{ position: 'absolute', left: 0, top: 0, width, height, opacity: 0.28 }}
        contentFit="contain"
      />
      <View
        style={{
          position: 'absolute',
          left: boxLeft + boxWidth * 0.08,
          top: boxTop + boxHeight * 0.08,
          width: boxWidth * 0.1,
          height: boxHeight * 0.7,
          borderRadius: 99,
          backgroundColor: 'rgba(255,255,255,0.45)',
        }}
      />
      {goalArt && tag > 0 ? (
        <>
          <Svg
            width={boxWidth + 8}
            height={4}
            style={{ position: 'absolute', left: boxLeft - 4, top: markTop }}>
            <Line x1={0} y1={2} x2={boxWidth + 8} y2={2} stroke="rgba(201,138,30,0.75)" strokeWidth={3} strokeDasharray="7 6" />
          </Svg>
          <View
            style={{
              position: 'absolute',
              left: boxLeft + boxWidth - 2,
              top: markTop - tag / 2,
              width: tag,
              height: tag,
              borderRadius: tag / 2,
              backgroundColor: '#FFFDF8',
              borderWidth: 3,
              borderColor: '#F2B33D',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Image source={goalArt} style={{ width: tag * 0.82, height: tag * 0.82 }} contentFit="contain" />
          </View>
        </>
      ) : null}
    </View>
  );
}
