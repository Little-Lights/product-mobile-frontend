import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';

import type { Stroke, StrokePoint } from '@/features/games/lib/stroke-paths';
import { speak } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const SIZE = 280;
const HIT_START = 36;
const HIT_CORRIDOR = 36;
const COVER = 0.85;

function distPx(a: StrokePoint, b: StrokePoint): number {
  const dx = (a.x - b.x) * SIZE;
  const dy = (a.y - b.y) * SIZE;
  return Math.sqrt(dx * dx + dy * dy);
}

function pathD(stroke: Stroke): string {
  return stroke.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x * SIZE} ${point.y * SIZE}`).join(' ');
}

function inkD(points: StrokePoint[]): string {
  if (points.length === 0) return '';
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x * SIZE} ${point.y * SIZE}`).join(' ');
}

function tangentAt(stroke: Stroke, index: number): number {
  const from = stroke[Math.max(0, index - 1)] ?? stroke[0];
  const to = stroke[Math.min(stroke.length - 1, index + 1)] ?? stroke[stroke.length - 1];
  return Math.atan2((to.y - from.y) * SIZE, (to.x - from.x) * SIZE);
}

function chevron(cx: number, cy: number, angle: number): string {
  const size = 8;
  const tipX = cx + Math.cos(angle) * size;
  const tipY = cy + Math.sin(angle) * size;
  const leftX = cx + Math.cos(angle + 2.5) * size;
  const leftY = cy + Math.sin(angle + 2.5) * size;
  const rightX = cx + Math.cos(angle - 2.5) * size;
  const rightY = cy + Math.sin(angle - 2.5) * size;
  return `${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`;
}

export function TraceEngine({
  strokes,
  label,
  guide = 'full',
  hintOn,
  paused,
  onComplete,
}: {
  strokes: Stroke[];
  label: string;
  guide?: 'full' | 'light' | 'minimal';
  hintOn: boolean;
  paused: boolean;
  onComplete: () => void;
}) {
  const [strokeIndex, setStrokeIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [sparkle, setSparkle] = useState(false);
  const [drawn, setDrawn] = useState<StrokePoint[][]>([]);
  const drawing = useRef(false);
  const covered = useRef(new Set<number>([0]));
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pulse] = useState(() => new Animated.Value(1));
  const active = useMemo(() => strokes[strokeIndex] ?? strokes[0] ?? [], [strokes, strokeIndex]);

  const bumpIdle = () => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(() => {
      speak('Start at the green dot and follow the path.', { force: true });
    }, 2800);
  };

  useEffect(() => {
    bumpIdle();
    return () => {
      if (idle.current) clearTimeout(idle.current);
    };
  }, [strokeIndex]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.18, duration: 520, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 520, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, strokeIndex]);

  const reset = () => {
    setStrokeIndex(0);
    setProgress(0);
    setSparkle(false);
    setDrawn([]);
    drawing.current = false;
    covered.current = new Set([0]);
  };

  const finishStroke = () => {
    setSparkle(true);
    speak('Yes!', { force: true });
    setDrawn((rows) => {
      const next = [...rows];
      next[strokeIndex] = active;
      return next;
    });
    if (strokeIndex + 1 >= strokes.length) {
      onComplete();
      return;
    }
    setTimeout(() => {
      setStrokeIndex((value) => value + 1);
      setProgress(0);
      setSparkle(false);
      drawing.current = false;
      covered.current = new Set([0]);
    }, 420);
  };

  const pointFromEvent = (x: number, y: number): StrokePoint => ({ x: x / SIZE, y: y / SIZE });

  const onGrant = (x: number, y: number) => {
    if (paused || active.length === 0) return;
    bumpIdle();
    const point = pointFromEvent(x, y);
    const anchor = progress === 0 ? active[0] : active[progress];
    if (!anchor || distPx(point, anchor) > HIT_START) return;
    drawing.current = true;
  };

  const onMove = (x: number, y: number) => {
    if (paused || !drawing.current || active.length === 0) return;
    bumpIdle();
    const point = pointFromEvent(x, y);
    const from = progress;
    const limit = Math.min(from + 3, active.length - 1);
    let next = from;
    for (let i = from; i <= limit; i += 1) {
      if (distPx(point, active[i]) <= HIT_CORRIDOR) next = i;
    }
    if (next > from) {
      for (let i = from; i <= next; i += 1) covered.current.add(i);
      setProgress(next);
    }
    setDrawn((rows) => {
      const copy = [...rows];
      copy[strokeIndex] = [...(copy[strokeIndex] ?? []), point];
      return copy;
    });
    const coverage = covered.current.size / active.length;
    if (next >= active.length - 2 && coverage >= COVER) finishStroke();
  };

  const trackWidth = guide === 'full' ? 28 : guide === 'light' ? 18 : 10;
  const showArrows = guide !== 'minimal';
  const arrowAt = [Math.floor(active.length * 0.35), Math.floor(active.length * 0.7)].filter((index) => index > 0 && index < active.length);

  return (
    <View style={{ alignItems: 'center' }}>
      <View
        onStartShouldSetResponder={() => !paused}
        onMoveShouldSetResponder={() => !paused}
        onResponderGrant={(event) => onGrant(event.nativeEvent.locationX, event.nativeEvent.locationY)}
        onResponderMove={(event) => onMove(event.nativeEvent.locationX, event.nativeEvent.locationY)}
        onResponderRelease={() => {
          drawing.current = false;
        }}
        style={{
          alignSelf: 'center',
          marginTop: 12,
          width: SIZE,
          height: SIZE,
          borderRadius: 24,
          backgroundColor: '#FFF8EA',
          borderWidth: 6,
          borderColor: '#C4A574',
          overflow: 'hidden',
        }}>
        <Text style={{ position: 'absolute', top: 8, alignSelf: 'center', ...geist('700'), fontSize: 18, color: parent.color.ink2 }}>{label}</Text>
        <Svg width={SIZE} height={SIZE}>
          {strokes.map((stroke, index) => (
            <Path
              key={`track-${index}`}
              d={pathD(stroke)}
              stroke={index < strokeIndex ? '#E8C56A' : guide === 'minimal' ? '#F3E4C4' : '#F0D7A8'}
              strokeWidth={trackWidth}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={guide === 'minimal' && index !== strokeIndex && index > strokeIndex ? 0.35 : 1}
            />
          ))}
          {drawn.map((points, index) =>
            points.length > 1 ? (
              <Path
                key={`ink-${index}`}
                d={inkD(points)}
                stroke={index < strokeIndex || (index === strokeIndex && sparkle) ? '#E2A23B' : '#E9854A'}
                strokeWidth={14}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null,
          )}
          {showArrows
            ? arrowAt.map((index) => {
                const point = active[index];
                if (!point) return null;
                return <Polygon key={`arrow-${index}`} points={chevron(point.x * SIZE, point.y * SIZE, tangentAt(active, index))} fill="#C4922A" />;
              })
            : null}
          {strokes.map((stroke, index) => {
            const start = stroke[0];
            if (!start) return null;
            const done = index < strokeIndex;
            const current = index === strokeIndex;
            return (
              <G key={`dot-${index}`}>
                <Circle
                  cx={start.x * SIZE}
                  cy={start.y * SIZE}
                  r={current ? 13 : 11}
                  fill={done ? '#E2A23B' : current ? '#2F8F56' : '#F4E6CC'}
                  stroke={current ? '#FFFFFF' : '#C4A574'}
                  strokeWidth={2}
                />
                {done ? (
                  <Path
                    d={`M ${start.x * SIZE - 5} ${start.y * SIZE} L ${start.x * SIZE - 1} ${start.y * SIZE + 4} L ${start.x * SIZE + 6} ${start.y * SIZE - 4}`}
                    stroke="#FFFFFF"
                    strokeWidth={2.4}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <SvgText
                    x={start.x * SIZE}
                    y={start.y * SIZE + 4}
                    fill={current ? '#FFFFFF' : '#3A2A18'}
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle">
                    {String(index + 1)}
                  </SvgText>
                )}
              </G>
            );
          })}
          {hintOn && active[progress] ? (
            <Circle cx={active[progress].x * SIZE} cy={active[progress].y * SIZE} r={14} fill="#F5C66B" opacity={0.9} />
          ) : null}
          {sparkle && active[active.length - 1] ? (
            <Circle cx={active[active.length - 1].x * SIZE} cy={active[active.length - 1].y * SIZE} r={16} fill="#F5C66B" />
          ) : null}
        </Svg>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: ((strokes[strokeIndex]?.[0]?.x ?? 0) * SIZE) - 13,
            top: ((strokes[strokeIndex]?.[0]?.y ?? 0) * SIZE) - 13,
            width: 26,
            height: 26,
            borderRadius: 13,
            transform: [{ scale: pulse }],
            borderWidth: 2,
            borderColor: 'rgba(47,143,86,0.35)',
          }}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try again"
        onPress={reset}
        style={{
          marginTop: 10,
          height: 40,
          paddingHorizontal: 18,
          borderRadius: 20,
          backgroundColor: '#FFFDF8',
          borderWidth: 1,
          borderColor: '#E8D7B8',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>Try again</Text>
      </Pressable>
    </View>
  );
}
