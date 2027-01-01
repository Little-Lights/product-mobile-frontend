import { Image } from 'expo-image';
import { useCallback, useMemo, useState } from 'react';
import { Animated, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { bfsPath, canWalk } from '@/features/games/lib/maze-generator';
import type { MazeCell, MazeQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const pip = require('../../../../assets/optimized/games/item-fox.webp');
const panda = require('../../../../assets/optimized/games/panda-cheering.webp');

function keyOf(cell: MazeCell): string {
  return `${cell.x},${cell.y}`;
}

function Arrow({ dir }: { dir: 'up' | 'down' | 'left' | 'right' }) {
  const points =
    dir === 'up' ? '28,12 44,40 12,40' : dir === 'down' ? '12,16 44,16 28,44' : dir === 'left' ? '40,12 40,44 12,28' : '16,12 44,28 16,44';
  return (
    <Svg width={56} height={56} viewBox="0 0 56 56">
      <Polygon points={points} fill="#B4532C" />
    </Svg>
  );
}

const arrowStyle = {
  width: 56,
  height: 56,
  borderRadius: 16,
  backgroundColor: '#FFF8EA',
  borderWidth: 1,
  borderColor: '#E8D7B8',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

export function MazeBoard({
  question,
  hintOn,
  paused,
  onComplete,
}: {
  question: MazeQuestion;
  hintOn: boolean;
  paused: boolean;
  onWrong?: () => void;
  onComplete: () => void;
}) {
  const size = question.cols;
  const { width, height } = useWindowDimensions();
  const cell = Math.floor(Math.min(width - 48, height * .36, 320) / size);
  const [here, setHere] = useState(question.start);
  const [visited, setVisited] = useState<string[]>([keyOf(question.start)]);
  const [shake] = useState(() => new Animated.Value(0));

  const hintCells = useMemo(() => {
    if (!hintOn) return new Set<string>();
    const path = bfsPath(here, question.goal, (from, to) => canWalk(question, from, to), size);
    return new Set(path.slice(1, 3).map(keyOf));
  }, [here, hintOn, question, size]);

  const bump = useCallback(() => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 6, duration: 40, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -6, duration: 40, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  const step = useCallback(
    (dx: number, dy: number) => {
      if (paused) return;
      const next = { x: here.x + dx, y: here.y + dy };
      if (next.x < 0 || next.y < 0 || next.x >= size || next.y >= question.rows || !canWalk(question, here, next)) {
        bump();
        return;
      }
      setHere(next);
      setVisited((rows) => (rows.includes(keyOf(next)) ? rows : [...rows, keyOf(next)]));
      if (next.x === question.goal.x && next.y === question.goal.y) onComplete();
    },
    [bump, here, onComplete, paused, question, size],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 16 || Math.abs(gesture.dy) > 16,
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) > Math.abs(gesture.dy)) step(gesture.dx > 0 ? 1 : -1, 0);
          else step(0, gesture.dy > 0 ? 1 : -1);
        },
      }),
    [step],
  );

  const wallAt = (x: number, y: number) => question.walls?.find((row) => row.x === x && row.y === y);

  return (
    <View style={{ alignSelf: 'center', marginTop: 12, alignItems: 'center' }}>
      <View
        {...pan.panHandlers}
        style={{
          width: cell * size + 6,
          height: cell * size + 6,
          backgroundColor: '#F6E7C8',
          borderRadius: 16,
          overflow: 'hidden',
          borderWidth: 3,
          borderColor: '#C4A574',
        }}>
        {Array.from({ length: size }, (_, y) => (
          <View key={`row-${y}`} style={{ flexDirection: 'row' }}>
            {Array.from({ length: size }, (_, x) => {
              const wall = wallAt(x, y);
              const onPip = here.x === x && here.y === y;
              const onGoal = question.goal.x === x && question.goal.y === y;
              const glow = hintCells.has(`${x},${y}`);
              const walked = visited.includes(`${x},${y}`);
              return (
                <View
                  key={`${x},${y}`}
                  style={{
                    width: cell,
                    height: cell,
                    backgroundColor: glow ? '#FFF1C4' : '#F6E7C8',
                    borderTopWidth: wall?.n ? 3 : 0,
                    borderRightWidth: wall?.e ? 3 : 0,
                    borderBottomWidth: wall?.s ? 3 : 0,
                    borderLeftWidth: wall?.w ? 3 : 0,
                    borderColor: '#6B4A28',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {walked && !onPip && !onGoal ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#C4922A' }} /> : null}
                  {onPip ? (
                    <Animated.View style={{ transform: [{ translateX: shake }] }}>
                      <Image accessible accessibilityLabel={`Pip, row ${y+1}, column ${x+1}`} source={pip} style={{ width: cell - 8, height: cell - 8 }} contentFit="contain" />
                    </Animated.View>
                  ) : null}
                  {!onPip && onGoal ? <Image accessible accessibilityLabel={`Panda, row ${y+1}, column ${x+1}`} source={panda} style={{ width: cell - 8, height: cell - 8 }} contentFit="contain" /> : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ marginTop: 12, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Up" onPress={() => step(0, -1)} style={arrowStyle}>
          <Arrow dir="up" />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Left" onPress={() => step(-1, 0)} style={arrowStyle}>
            <Arrow dir="left" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Down" onPress={() => step(0, 1)} style={arrowStyle}>
            <Arrow dir="down" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Right" onPress={() => step(1, 0)} style={arrowStyle}>
            <Arrow dir="right" />
          </Pressable>
        </View>
      </View>
      <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2, marginTop: 8 }}>Tap an arrow or swipe to walk.</Text>
    </View>
  );
}
