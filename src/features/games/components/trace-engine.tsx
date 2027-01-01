import { useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Stroke, StrokePoint } from '../lib/stroke-paths';
import { Text } from '@/features/games/components/game-text';
import { geist } from '@/theme/tokens';

function path(points: Stroke) {
  return points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x * 280} ${y * 280}`).join(' ');
}

const button = { borderRadius: 18, paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' as const };
const caption = { ...geist('700'), fontSize: 16, color: '#244D40' };
type Ink = { points: Stroke; color: string };

export function TraceEngine({ strokes, label, guide = 'full', hintOn, paused, onComplete, onDecorate }: {
  strokes: Stroke[];
  label: string;
  guide?: 'full' | 'light' | 'minimal';
  hintOn: boolean;
  paused: boolean;
  onComplete: () => void;
  onDecorate?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width - 48, Math.max(212, height * .36), 354);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(0);
  const [ink, setInk] = useState<Ink[]>([]);
  const [color, setColor] = useState('#DB5737');
  const cursor = useRef(0);
  const drawing = useRef(false);
  const finished = useRef(false);
  const active = strokes[index];
  const decorating = !active && !!onDecorate;
  const point = active?.[position];
  const showGuide = hintOn || guide === 'full';
  const distance = (a: StrokePoint, b: StrokePoint) => Math.hypot(a.x - b.x, a.y - b.y) * size;
  const normalize = (x: number, y: number) => ({ x: x / size, y: y / size });

  function advance(next: number) {
    if (paused || !active || finished.current) return;
    if (next < active.length - 1) {
      cursor.current = next;
      setPosition(next);
      return;
    }
    drawing.current = false;
    cursor.current = 0;
    setPosition(0);
    setIndex(index + 1);
    if (index + 1 === strokes.length) {
      finished.current = true;
      if (onDecorate) onDecorate();
      else onComplete();
    }
  }

  function begin(p: StrokePoint) {
    if (paused) return;
    if (decorating) {
      drawing.current = true;
      setInk(rows => [...rows.slice(-79), { points: [p], color }]);
    } else if (point && distance(p, point) <= 36) {
      drawing.current = true;
      advance(position + 1);
    }
  }

  function move(p: StrokePoint) {
    if (paused || !drawing.current) return;
    if (decorating) {
      setInk(rows => {
        const last = rows[rows.length - 1];
        if (!last || last.points.length >= 600 || distance(last.points[last.points.length - 1], p) < 2) return rows;
        return [...rows.slice(0, -1), { ...last, points: [...last.points, p] }];
      });
      return;
    }
    // Only accept nearby points ahead on this stroke, so loops cannot skip to the end.
    let best = cursor.current;
    let nearest = distance(p, active[best]);
    for (let i = best + 1; i < Math.min(active.length, cursor.current + 7); i++) {
      const d = distance(p, active[i]);
      if (d < nearest) {
        nearest = d;
        best = i;
      }
    }
    if (best > cursor.current && nearest <= (showGuide ? 38 : 28)) advance(best);
  }

  const stop = () => { drawing.current = false; };
  return (
    <View style={{ alignItems: 'center', gap: 10, marginTop: 10 }}>
      <View accessible accessibilityRole="image" accessibilityLabel={decorating ? `Draw on your ${label}` : `${label}, stroke ${Math.min(index + 1, strokes.length)} of ${strokes.length}`}
        onStartShouldSetResponder={() => !paused}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: e }) => begin(normalize(e.locationX, e.locationY))}
        onResponderMove={({ nativeEvent: e }) => move(normalize(e.locationX, e.locationY))}
        onResponderTerminate={stop} onResponderRelease={stop}
        style={{ width: size, height: size, borderRadius: 26, overflow: 'hidden', backgroundColor: '#FFFDF7', touchAction: 'none' }}>
        <View pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 280 280">
            {strokes.map((stroke, i) => (
              <Path key={i} d={path(stroke)} stroke={i < index ? '#24775E' : i === index ? '#D6B37E' : '#EDE3D0'}
                strokeWidth={i < index ? 10 : showGuide ? 24 : guide === 'light' ? 16 : 9}
                fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {point && position > 0 ? <Path d={path(active.slice(0, position + 1))} stroke="#24775E" strokeWidth={11}
              fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
            {point ? <>
              <Circle cx={active[active.length - 1].x * 280} cy={active[active.length - 1].y * 280} r={9} fill="#A9542C" />
              {active.slice(position + 1, position + 6).map((p, i) => (
                <Circle key={i} cx={p.x * 280} cy={p.y * 280} r={4} fill="#876338" />
              ))}
              <Circle cx={point.x * 280} cy={point.y * 280} r={14} fill="#238155" stroke="#fff" strokeWidth={3} />
            </> : null}
            {ink.map((line, i) => line.points.length === 1
              ? <Circle key={i} cx={line.points[0].x * 280} cy={line.points[0].y * 280} r={7} fill={line.color} />
              : <Path key={i} d={path(line.points)} stroke={line.color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          </Svg>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {decorating ? <>
          <Pressable accessibilityRole="button" accessibilityLabel="Change ink colour"
            onPress={() => setColor(color === '#DB5737' ? '#4C64BD' : '#DB5737')}
            style={[button, { backgroundColor: color }]}><Text style={{ ...caption, color: 'white' }}>✎</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Undo last mark" onPress={() => setInk(rows => rows.slice(0,-1))}
            style={[button, { backgroundColor: '#fff' }]}><Text style={caption}>↶ Undo</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Finish drawing" disabled={!ink.length || paused} onPress={onComplete}
            style={[button, { backgroundColor: ink.length ? '#CBEEDC' : '#EEE' }]}><Text style={caption}>✓ Done</Text></Pressable>
        </> : <>
          <Pressable accessibilityRole="button" disabled={paused || !point} onPress={() => { cursor.current = 0; setPosition(0); setIndex(0); }}
            style={[button, { backgroundColor: '#fff' }]}><Text style={caption}>↶ Reset</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Trace the next part" disabled={paused || !point}
            onPress={() => advance(position + Math.ceil(active.length / 4))}
            style={[button, { backgroundColor: '#CBEEDC' }]}><Text style={caption}>Trace  →</Text></Pressable>
        </>}
      </View>
    </View>
  );
}
