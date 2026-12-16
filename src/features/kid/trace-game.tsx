import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';

import { KidBack, KidButton, KidLock, KidScreen, KidTitle, usePx } from '@/features/kid/kit';
import { FeedbackLine, GameProgress, GameScore, gameGold, gameInk, gamePurple } from '@/features/kid/game-stage';
import { GameDone, HintButton, useAnswerPoints, usePayHint } from '@/features/kid/play-games';
import { speak, stopSpeaking } from '@/features/kid/speech';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const BOX = 300;
const REACH = 56;

type Point = { x: number; y: number };

type Stroke = { points: Point[]; hint: string; badge: Point };

type Shape = { title: string; say: string; strokes: Stroke[] };

function line(from: Point, to: Point, count: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const t = count === 1 ? 0 : index / (count - 1);
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  });
}

function quad(from: Point, bend: Point, to: Point, count: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const t = count === 1 ? 0 : index / (count - 1);
    const u = 1 - t;
    return {
      x: u * u * from.x + 2 * u * t * bend.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * bend.y + t * t * to.y,
    };
  });
}

function circle(cx: number, cy: number, radius: number, count: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const t = (index / count) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(t) * radius, y: cy + Math.sin(t) * radius };
  });
}

function toPath(points: Point[]) {
  const first = points[0];
  if (!first) return '';
  return `M ${first.x.toFixed(1)} ${first.y.toFixed(1)} ${points
    .slice(1)
    .map((point) => `L ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')}`;
}

function coveredPath(points: Point[], hits: boolean[]) {
  const runs: string[] = [];
  let run: Point[] = [];
  points.forEach((point, index) => {
    if (hits[index]) {
      run.push(point);
      return;
    }
    if (run.length > 1) runs.push(toPath(run));
    run = [];
  });
  if (run.length > 1) runs.push(toPath(run));
  return runs;
}

const shapes: Shape[] = [
  {
    title: 'Trace the line',
    say: 'Trace the line. Start at the green dot.',
    strokes: [{ points: line({ x: 48, y: 150 }, { x: 252, y: 150 }, 28), hint: 'Trace the line.', badge: { x: 48, y: 150 } }],
  },
  {
    title: 'Trace the hill',
    say: 'Trace the hill. Start at the green dot.',
    strokes: [
      {
        points: quad({ x: 46, y: 210 }, { x: 150, y: 62 }, { x: 254, y: 210 }, 36),
        hint: 'Trace the hill.',
        badge: { x: 46, y: 210 },
      },
    ],
  },
  {
    title: 'Trace the circle',
    say: 'Trace the circle. Go all the way around.',
    strokes: [{ points: circle(150, 150, 96, 52), hint: 'Trace the circle.', badge: { x: 150, y: 54 } }],
  },
  {
    title: 'Trace the letter A',
    say: 'Trace the letter A. Start at the green dot.',
    strokes: [
      {
        points: line({ x: 150, y: 52 }, { x: 78, y: 248 }, 30),
        hint: 'Down this side.',
        badge: { x: 150, y: 52 },
      },
      {
        points: line({ x: 150, y: 52 }, { x: 222, y: 248 }, 30),
        hint: 'Now the other side.',
        badge: { x: 176, y: 78 },
      },
      {
        points: line({ x: 108, y: 162 }, { x: 192, y: 162 }, 18),
        hint: 'Now the line across.',
        badge: { x: 108, y: 162 },
      },
    ],
  },
];

type Pad = {
  locked: boolean;
  fingerDown: boolean;
  hold: boolean;
  stepped: boolean;
  moves: number;
  hits: boolean[];
  stroke: Point[];
  ink: Point[];
  waiting: boolean;
  shapeIndex: number;
  strokeIndex: number;
  box: { w: number; h: number };
};

type TraceSetters = {
  setHits: (hits: boolean[]) => void;
  setInk: (ink: Point[]) => void;
  setStrokeIndex: (index: number) => void;
  setShapeIndex: (index: number) => void;
  setNote: (note: string) => void;
  setWaiting: (waiting: boolean) => void;
  setDone: (done: boolean) => void;
};

function emptyHits(points: Point[]) {
  return points.map(() => false);
}

function freshPad(): Pad {
  const points = shapes[0]?.strokes[0]?.points ?? [];
  return {
    locked: false,
    fingerDown: false,
    hold: false,
    stepped: false,
    moves: 0,
    hits: emptyHits(points),
    stroke: points,
    ink: [],
    waiting: false,
    shapeIndex: 0,
    strokeIndex: 0,
    box: { w: 1, h: 1 },
  };
}

function loadPad(pad: Pad, shapeAt: number, strokeAt: number) {
  const points = shapes[shapeAt]?.strokes[strokeAt]?.points ?? [];
  pad.shapeIndex = shapeAt;
  pad.strokeIndex = strokeAt;
  pad.stroke = points;
  pad.hits = emptyHits(points);
  pad.ink = [];
  pad.moves = 0;
  pad.stepped = false;
  pad.waiting = false;
  pad.locked = pad.fingerDown;
  pad.hold = pad.fingerDown;
}

function createTrace(setters: TraceSetters) {
  let live = true;
  let onShape: (index: number) => void = () => undefined;
  const pad = freshPad();

  function finishStroke() {
    if (pad.locked) return;
    pad.locked = true;
    pad.hold = true;
    const current = shapes[pad.shapeIndex];
    if (!current) return;
    if (pad.strokeIndex < current.strokes.length - 1) {
      const nextStroke = pad.strokeIndex + 1;
      const points = current.strokes[nextStroke]?.points ?? [];
      pad.strokeIndex = nextStroke;
      pad.stroke = points;
      pad.hits = emptyHits(points);
      pad.ink = [];
      pad.moves = 0;
      pad.stepped = false;
      setters.setStrokeIndex(nextStroke);
      setters.setHits(pad.hits.slice());
      setters.setInk([]);
      setters.setNote('');
      speak(current.strokes[nextStroke]?.hint ?? 'Next line');
      return;
    }
    pad.stepped = true;
    pad.waiting = true;
    const shapeAt = pad.shapeIndex;
    setters.setWaiting(true);
    setters.setNote('Nice!');
    onShape(shapeAt);
    speak('Yes! Great job!');
  }

  function pushInk(point: Point) {
    const last = pad.ink[pad.ink.length - 1];
    if (last) {
      const dx = last.x - point.x;
      const dy = last.y - point.y;
      if (dx * dx + dy * dy < 16) return;
    }
    if (pad.ink.length > 480) pad.ink.shift();
    pad.ink.push(point);
    setters.setInk(pad.ink.slice());
  }

  function mark(x: number, y: number) {
    if (pad.locked || pad.waiting) return;
    const point = { x: (x / pad.box.w) * BOX, y: (y / pad.box.h) * BOX };
    pushInk(point);
    const guide = pad.stroke;
    const next = pad.hits.slice();
    let changed = false;
    guide.forEach((spot, index) => {
      const dx = spot.x - point.x;
      const dy = spot.y - point.y;
      if (dx * dx + dy * dy <= REACH * REACH && !next[index]) {
        next[index] = true;
        changed = true;
      }
    });
    pad.moves += 1;
    if (!changed) return;
    pad.hits = next;
    setters.setHits(next);
    const covered = next.filter(Boolean).length / Math.max(1, guide.length);
    const started = Boolean(next[0]);
    const ended = Boolean(next[guide.length - 1]);
    if (pad.moves >= 3 && covered >= 0.58 && started && ended) finishStroke();
  }

  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .maxPointers(1)
    .onBegin((event) => {
      pad.fingerDown = true;
      if (pad.hold) return;
      pad.locked = false;
      mark(event.x, event.y);
    })
    .onUpdate((event) => {
      if (!pad.fingerDown || pad.hold) return;
      mark(event.x, event.y);
    })
    .onFinalize(() => {
      pad.fingerDown = false;
      if (pad.stepped) return;
      pad.hold = false;
      pad.locked = false;
    });

  return {
    gesture,
    stop() {
      live = false;
    },
    place(width: number, height: number) {
      pad.box = { w: width, h: height };
    },
    erase() {
      const shapeAt = pad.shapeIndex;
      loadPad(pad, shapeAt, 0);
      pad.fingerDown = false;
      pad.locked = false;
      pad.hold = false;
      setters.setWaiting(false);
      setters.setStrokeIndex(0);
      setters.setHits(pad.hits.slice());
      setters.setInk([]);
      setters.setNote('');
    },
    next() {
      if (!live || !pad.waiting) return;
      const shapeAt = pad.shapeIndex;
      if (shapeAt >= shapes.length - 1) {
        setters.setDone(true);
        return;
      }
      loadPad(pad, shapeAt + 1, 0);
      pad.locked = false;
      pad.hold = false;
      setters.setWaiting(false);
      setters.setShapeIndex(pad.shapeIndex);
      setters.setStrokeIndex(0);
      setters.setHits(pad.hits.slice());
      setters.setInk([]);
      setters.setNote('');
    },
    again() {
      pad.fingerDown = false;
      loadPad(pad, 0, 0);
      pad.locked = false;
      pad.hold = false;
      setters.setDone(false);
      setters.setWaiting(false);
      setters.setShapeIndex(0);
      setters.setStrokeIndex(0);
      setters.setHits(pad.hits.slice());
      setters.setInk([]);
      setters.setNote('');
    },
    listen(fn: (index: number) => void) {
      onShape = fn;
    },
  };
}

export function TraceGame() {
  const px = usePx();
  const [shapeIndex, setShapeIndex] = useState(0);
  const [strokeIndex, setStrokeIndex] = useState(0);
  const [hits, setHits] = useState<boolean[]>(() => emptyHits(shapes[0]?.strokes[0]?.points ?? []));
  const [ink, setInk] = useState<Point[]>([]);
  const [note, setNote] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [done, setDone] = useState(false);
  const { award, reset: resetPoints, score, burst } = useAnswerPoints('trace');
  const [trace] = useState(() => createTrace({ setHits, setInk, setStrokeIndex, setShapeIndex, setNote, setWaiting, setDone }));
  useEffect(() => {
    trace.listen((index) => {
      void award(`trace-${index}`);
    });
  }, [award, trace]);
  const hints = usePayHint('trace');
  const [hintedShape, setHintedShape] = useState(-1);
  const hinted = hintedShape === shapeIndex;
  const shape = shapes[shapeIndex];

  useEffect(() => {
    const current = shapes[shapeIndex];
    if (!current || done) return;
    speak(current.say);
    return () => stopSpeaking();
  }, [done, shapeIndex]);

  useEffect(() => {
    return () => trace.stop();
  }, [trace]);

  if (done) {
    return (
      <GameDone
        line="You traced every shape."
        gameKey="trace"
        points={score}
        onAgain={() => {
          hints.reset();
          resetPoints();
          setHintedShape(-1);
          setWaiting(false);
          trace.again();
        }}
      />
    );
  }

  if (!shape) return null;
  const active = shape.strokes[strokeIndex];

  const inkPath = toPath(ink);
  const lastShape = shapeIndex >= shapes.length - 1;

  return (
    <KidScreen
      bg="play"
      left={<KidBack to="/child/game" />}
      center={<KidTitle size={26}>Trace</KidTitle>}
      right={<KidLock />}
      foot={
        <>
          {waiting ? <KidButton label={lastShape ? 'Finish' : 'Next'} onPress={trace.next} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try again"
            onPress={trace.erase}
            style={({ pressed }) => ({
              height: px(64),
              borderRadius: px(32),
              backgroundColor: '#FFFFFF',
              borderWidth: 2,
              borderColor: '#E4DDF8',
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}>
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: gameInk }}>Try again</Text>
          </Pressable>
        </>
      }>
      <View style={{ flex: 1, width: '100%', paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={shapeIndex} total={shapes.length} tint={gameGold} />
          <GameScore score={score} burst={burst} />
        </View>
        <Text
          style={{
            marginTop: px(10),
            fontFamily: fontFamily.nunito,
            fontWeight: '800',
            fontSize: px(26),
            color: gameInk,
          }}>
          {shape.title}
        </Text>
        <FeedbackLine kind={waiting ? 'yes' : null} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <GestureDetector gesture={trace.gesture}>
            <View
              accessibilityLabel={shape.title}
              accessibilityHint="Drag your finger along the line"
              collapsable={false}
              onLayout={(event) => {
                trace.place(Math.max(1, event.nativeEvent.layout.width), Math.max(1, event.nativeEvent.layout.height));
              }}
              style={{
                width: '100%',
                aspectRatio: 1,
                maxHeight: px(360),
                borderRadius: px(32),
                backgroundColor: '#FFFDF8',
                borderWidth: 4,
                borderColor: '#FFFFFF',
                overflow: 'hidden',
                boxShadow: '0px 18px 36px -24px rgba(89,70,184,0.4)',
                touchAction: 'none',
              }}>
              <Svg width="100%" height="100%" viewBox={`0 0 ${BOX} ${BOX}`}>
                {shape.strokes.map((stroke, index) => {
                  const finished = index < strokeIndex || (waiting && index === strokeIndex);
                  const current = index === strokeIndex && !waiting;
                  const guide = toPath(stroke.points);
                  return (
                    <Path
                      key={`guide-${index}`}
                      d={guide}
                      stroke={finished ? '#C9F3E2' : current ? '#FFE7A8' : '#F4EFE6'}
                      strokeWidth={finished ? 40 : 42}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
                {active && !waiting
                  ? coveredPath(active.points, hits).map((d, index) => (
                      <Path key={`cover-${index}`} d={d} stroke={gameGold} strokeWidth={22} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    ))
                  : null}
                {inkPath ? (
                  <Path d={inkPath} stroke={gamePurple} strokeWidth={16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
              </Svg>
              {shape.strokes.map((stroke, index) => {
                const finished = index < strokeIndex || (waiting && index <= strokeIndex);
                const current = index === strokeIndex && !waiting;
                if (!current && !finished) return null;
                const dot = current ? px(40) : px(28);
                return (
                  <View
                    key={`badge-${index}`}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: `${(stroke.badge.x / BOX) * 100}%`,
                      top: `${(stroke.badge.y / BOX) * 100}%`,
                      width: dot,
                      height: dot,
                      marginLeft: -dot / 2,
                      marginTop: -dot / 2,
                      borderRadius: dot / 2,
                      backgroundColor: '#3A9E86',
                      borderWidth: current ? 4 : 0,
                      borderColor: '#DDF6EE',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: current ? '0px 0px 0px 8px rgba(58,158,134,0.25)' : undefined,
                    }}>
                    {shape.strokes.length > 1 ? (
                      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(14), color: '#FFFFFF' }}>{String(index + 1)}</Text>
                    ) : (
                      <View style={{ width: px(12), height: px(12), borderRadius: px(6), backgroundColor: '#FFFFFF' }} />
                    )}
                  </View>
                );
              })}
            </View>
          </GestureDetector>
        </View>
        <Text style={{ marginTop: px(8), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(16), color: '#6E6788', textAlign: 'center' }}>
          {note || 'Start at the green dot. A close line is enough.'}
        </Text>
        <HintButton
          used={hinted || waiting}
          onPress={() => {
            if (hinted || waiting || !shape) return;
            void hints.pay(`trace-${shapeIndex}`).then((paid) => {
              if (!paid) return;
              const line = shape.strokes[strokeIndex]?.hint || 'Start at the green dot.';
              setNote(line);
              speak(line);
              setHintedShape(shapeIndex);
            });
          }}
        />
      </View>
    </KidScreen>
  );
}
