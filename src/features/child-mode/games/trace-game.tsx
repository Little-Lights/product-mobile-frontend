import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';

import { recordHint } from '@/api/endpoints/games';
import type { GameQuestion } from '@/api/schemas';
import { KidBack, KidBody, KidButton, KidLock, KidScreen, KidTitle, usePx } from '@/features/child-mode/components/kit';
import { FeedbackLine, GameProgress, GameScore, PromptCard, gameDeep, gameGold, gameInk, gamePurple } from '@/features/child-mode/components/game-stage';
import { GameDone, HintButton, useAnswerPoints, usePayHint } from '@/features/child-mode/games/play-games';
import { shuffleArray, useLiveQuestions } from '@/features/child-mode/lib/live-questions';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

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

const fallbackShapes: Shape[] = [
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

function createDrawController(
  setStrokes: (updater: (current: Point[][]) => Point[][]) => void,
  setActive: (pts: Point[]) => void,
) {
  let box = { w: 1, h: 1 };
  let activePts: Point[] = [];
  let locked = false;

  function toBox(x: number, y: number): Point {
    return {
      x: Math.max(0, Math.min(BOX, (x / Math.max(1, box.w)) * BOX)),
      y: Math.max(0, Math.min(BOX, (y / Math.max(1, box.h)) * BOX)),
    };
  }

  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => {
      if (locked) return;
      const pt = toBox(event.x, event.y);
      activePts = [pt];
      setActive([pt]);
    })
    .onUpdate((event) => {
      if (locked) return;
      const pt = toBox(event.x, event.y);
      const prev = activePts[activePts.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 3) {
        activePts = [...activePts, pt];
        setActive(activePts);
      }
    })
    .onEnd(() => {
      if (activePts.length > 0) {
        const finished = activePts;
        setStrokes((current) => [...current, finished]);
      }
      activePts = [];
      setActive([]);
    })
    .onFinalize(() => {
      if (activePts.length > 0) {
        const finished = activePts;
        setStrokes((current) => [...current, finished]);
        activePts = [];
        setActive([]);
      }
    });

  return {
    gesture,
    setBox(w: number, h: number) {
      box = { w: Math.max(1, w), h: Math.max(1, h) };
    },
    setLocked(value: boolean) {
      locked = value;
    },
    clear() {
      activePts = [];
      setActive([]);
      setStrokes(() => []);
    },
  };
}

/** Reusable interactive touch drawing pad used by both Draw/Trace and lesson DRAWING questions. */
export function FreehandDrawingPad({
  disabled = false,
  imageUrl,
  onHasInkChange,
}: {
  disabled?: boolean;
  imageUrl?: string | null;
  onHasInkChange?: (hasInk: boolean) => void;
}) {
  const px = usePx();
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [active, setActive] = useState<Point[]>([]);
  const [controller] = useState(() => createDrawController(setStrokes, setActive));

  useEffect(() => {
    controller.setLocked(disabled);
  }, [controller, disabled]);

  useEffect(() => {
    onHasInkChange?.(strokes.length > 0 || active.length > 1);
  }, [active.length, onHasInkChange, strokes.length]);

  const hasInk = strokes.length > 0 || active.length > 0;

  return (
    <View style={{ width: '100%', alignItems: 'center', gap: px(10) }}>
      {imageUrl ? (
        <View
          style={{
            width: '100%',
            height: px(136),
            borderRadius: px(24),
            backgroundColor: '#FFFFFF',
            borderWidth: 3,
            borderColor: '#E8E3F6',
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Image source={{ uri: imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
        </View>
      ) : null}
      <View
        style={{
          width: '100%',
          maxWidth: px(330),
          aspectRatio: 1,
          borderRadius: px(32),
          backgroundColor: '#FFFFFF',
          borderWidth: 5,
          borderColor: '#E8E3F6',
          overflow: 'hidden',
          boxShadow: '0px 18px 36px -24px rgba(89,70,184,0.45)',
        }}>
        <GestureDetector gesture={controller.gesture}>
          <View
            collapsable={false}
            onLayout={(event) => {
              controller.setBox(event.nativeEvent.layout.width, event.nativeEvent.layout.height);
            }}
            style={{ width: '100%', height: '100%' }}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${BOX} ${BOX}`}>
              {strokes.map((pts, idx) =>
                pts.length > 1 ? (
                  <Path
                    key={idx}
                    d={toPath(pts)}
                    stroke={gamePurple}
                    strokeWidth={12}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null,
              )}
              {active.length > 1 ? (
                <Path
                  d={toPath(active)}
                  stroke={gamePurple}
                  strokeWidth={12}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
            {!hasInk ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text
                  style={{
                    fontFamily: fontFamily.nunito,
                    fontWeight: '700',
                    fontSize: px(18),
                    color: '#B3A99D',
                  }}>
                  Draw with your finger here
                </Text>
              </View>
            ) : null}
          </View>
        </GestureDetector>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Clear drawing"
        disabled={disabled || !hasInk}
        onPress={() => controller.clear()}
        style={({ pressed }) => ({
          height: px(46),
          paddingHorizontal: px(20),
          borderRadius: px(23),
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled || !hasInk ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: gameDeep }}>Clear</Text>
      </Pressable>
    </View>
  );
}

export function TraceGame() {
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const live = useLiveQuestions(childId, 'DRAWING');

  if (live.isLoading) {
    return (
      <KidScreen bg="play" left={<KidBack to="/child/game" />} center={<KidTitle size={26}>Draw</KidTitle>} right={<KidLock />}>
        <KidBody>Loading drawing prompts...</KidBody>
      </KidScreen>
    );
  }

  if (live.questions.length > 0) {
    return <LiveDrawGame childId={childId} questions={live.questions.map((row) => row.question)} />;
  }

  return <FallbackTraceGame />;
}

function LiveDrawGame({ childId, questions }: { childId: number; questions: GameQuestion[] }) {
  const px = usePx();
  const [deal, setDeal] = useState(1);
  const [index, setIndex] = useState(0);
  const [hasInk, setHasInk] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [done, setDone] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const points = useAnswerPoints('trace');
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  const deck = useMemo(() => {
    void deal;
    return shuffleArray(questions).slice(0, 6);
  }, [deal, questions]);

  const current = deck[index] ?? deck[0];
  const prompt = current?.text?.trim() || 'Draw it here!';
  const pictureUri = mediaUrl(current?.image_url);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  useEffect(() => {
    if (done || !current) return;
    speak(prompt);
    return () => stopSpeaking();
  }, [current, done, prompt]);

  function finishPrompt() {
    if (!current || !hasInk || waiting) return;
    setWaiting(true);
    void points.award(`draw-${current.id}-${deal}`);
    speak('Yes! Great job!');
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!mounted.current) return;
      setWaiting(false);
      setHasInk(false);
      setHintText(null);
      if (index >= deck.length - 1) {
        setDone(true);
        return;
      }
      setIndex((value) => value + 1);
    }, 850);
  }

  async function onHint() {
    if (!current || !current.has_hint || hintText || waiting || childId <= 0) return;
    try {
      const result = await recordHint(current.id, childId);
      if (!mounted.current) return;
      setHintText(result.hint);
      speak(result.hint);
    } catch {
      speak('Try again');
    }
  }

  if (!current) return null;

  if (done) {
    return (
      <GameDone
        line="You finished every drawing!"
        gameKey="trace"
        points={points.score}
        onAgain={() => {
          points.reset();
          setDeal((value) => value + 1);
          setIndex(0);
          setHasInk(false);
          setWaiting(false);
          setHintText(null);
          setDone(false);
        }}
      />
    );
  }

  return (
    <KidScreen
      bg="play"
      left={<KidBack to="/child/game" />}
      center={<KidTitle size={26}>Draw</KidTitle>}
      right={<KidLock />}
      scroll
      start
      foot={<KidButton label={index >= deck.length - 1 ? 'All done!' : 'Next'} disabled={!hasInk || waiting} onPress={finishPrompt} />}>
      <View style={{ width: '100%', alignItems: 'center', gap: px(12), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={index} total={deck.length} tint={gameGold} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ alignSelf: 'flex-start', fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`DRAW ${index + 1} OF ${deck.length}`}
        </Text>
        <PromptCard text={prompt} hint={hintText} onSpeak={() => speak(prompt)} />
        <FeedbackLine kind={waiting ? 'yes' : null} />
        <FreehandDrawingPad key={`${deal}-${current.id}`} disabled={waiting} imageUrl={pictureUri} onHasInkChange={setHasInk} />
        {current.has_hint ? (
          <HintButton used={Boolean(hintText) || waiting} coins={false} onPress={() => void onHint()} />
        ) : null}
      </View>
    </KidScreen>
  );
}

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

function freshPad(firstShape: Shape | undefined): Pad {
  const points = firstShape?.strokes[0]?.points ?? [];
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

function createTraceController(initialShapes: Shape[], setters: TraceSetters) {
  let shapeList = initialShapes;
  let onShapeDone: (shapeIndex: number) => void = () => undefined;
  const pad = freshPad(shapeList[0]);

  function loadStroke(shapeIdx: number, strokeIdx: number) {
    const points = shapeList[shapeIdx]?.strokes[strokeIdx]?.points ?? [];
    pad.shapeIndex = shapeIdx;
    pad.strokeIndex = strokeIdx;
    pad.stroke = points;
    pad.hits = emptyHits(points);
    pad.ink = [];
    pad.waiting = false;
    pad.fingerDown = false;
    pad.locked = false;
    pad.hold = false;
    pad.stepped = false;
    pad.moves = 0;
    setters.setShapeIndex(shapeIdx);
    setters.setStrokeIndex(strokeIdx);
    setters.setHits(pad.hits.slice());
    setters.setInk([]);
    setters.setWaiting(false);
  }

  function advance() {
    const activeShape = shapeList[pad.shapeIndex];
    if (!activeShape) return;
    const nextStroke = pad.strokeIndex + 1;
    if (nextStroke < activeShape.strokes.length) {
      loadStroke(pad.shapeIndex, nextStroke);
      const nextHint = activeShape.strokes[nextStroke]?.hint ?? '';
      setters.setNote(nextHint);
      speak(nextHint || 'Now the next line.');
      return;
    }
    pad.waiting = true;
    setters.setWaiting(true);
    setters.setNote('Great tracing!');
    onShapeDone(pad.shapeIndex);
    speak('Yes! Great job!');
  }

  function mark(x: number, y: number) {
    if (pad.waiting || pad.locked) return;
    const point: Point = {
      x: Math.max(0, Math.min(BOX, (x / Math.max(1, pad.box.w)) * BOX)),
      y: Math.max(0, Math.min(BOX, (y / Math.max(1, pad.box.h)) * BOX)),
    };
    const last = pad.ink[pad.ink.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= 4) {
      if (pad.ink.length > 480) pad.ink.shift();
      pad.ink.push(point);
      setters.setInk(pad.ink.slice());
    }
    let changed = false;
    pad.stroke.forEach((target, idx) => {
      if (!pad.hits[idx] && Math.hypot(point.x - target.x, point.y - target.y) <= REACH) {
        pad.hits[idx] = true;
        changed = true;
      }
    });
    if (changed) {
      setters.setHits(pad.hits.slice());
      const covered = pad.hits.filter(Boolean).length;
      if (pad.stroke.length > 0 && covered / pad.stroke.length >= 0.72) {
        pad.locked = true;
        advance();
      }
    }
  }

  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => {
      if (pad.waiting) return;
      pad.fingerDown = true;
      mark(event.x, event.y);
    })
    .onUpdate((event) => {
      if (!pad.fingerDown || pad.waiting) return;
      mark(event.x, event.y);
    })
    .onEnd(() => {
      pad.fingerDown = false;
    })
    .onFinalize(() => {
      pad.fingerDown = false;
    });

  return {
    gesture,
    setBox(w: number, h: number) {
      pad.box = { w: Math.max(1, w), h: Math.max(1, h) };
    },
    setOnShapeDone(fn: (shapeIndex: number) => void) {
      onShapeDone = fn;
    },
    getStrokePoints() {
      return pad.stroke;
    },
    nextShape() {
      if (!pad.waiting) return;
      const next = pad.shapeIndex + 1;
      if (next >= shapeList.length) {
        setters.setDone(true);
        return;
      }
      loadStroke(next, 0);
      setters.setNote('');
    },
    restart(nextShapes: Shape[]) {
      shapeList = nextShapes;
      loadStroke(0, 0);
      setters.setNote('');
      setters.setDone(false);
    },
  };
}

function FallbackTraceGame() {
  const px = usePx();
  const [deal, setDeal] = useState(1);
  const [shapes, setShapes] = useState<Shape[]>(() => shuffleArray(fallbackShapes));
  const [shapeIndex, setShapeIndex] = useState(0);
  const [strokeIndex, setStrokeIndex] = useState(0);
  const [hits, setHits] = useState<boolean[]>(() => emptyHits(shapes[0]?.strokes[0]?.points ?? []));
  const [ink, setInk] = useState<Point[]>([]);
  const [note, setNote] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [done, setDone] = useState(false);
  const [hintedShape, setHintedShape] = useState(-1);
  const hints = usePayHint('trace');
  const points = useAnswerPoints('trace');

  const [controller] = useState(() =>
    createTraceController(shapes, {
      setHits,
      setInk,
      setStrokeIndex,
      setShapeIndex,
      setNote,
      setWaiting,
      setDone,
    }),
  );

  useEffect(() => {
    controller.setOnShapeDone((idx) => {
      void points.award(`trace-${idx}-${deal}`);
    });
  }, [controller, deal, points]);

  const shape = shapes[shapeIndex] ?? shapes[0];
  const activeStrokePoints = shape?.strokes[strokeIndex]?.points ?? [];
  const hinted = hintedShape === shapeIndex;

  useEffect(() => {
    if (done || !shape) return;
    speak(shape.say);
    return () => stopSpeaking();
  }, [done, shape]);

  if (!shape) return null;

  if (done) {
    return (
      <GameDone
        line="You traced every shape."
        gameKey="trace"
        points={points.score}
        onAgain={() => {
          hints.reset();
          points.reset();
          const fresh = shuffleArray(fallbackShapes);
          setShapes(fresh);
          setDeal((value) => value + 1);
          setHintedShape(-1);
          controller.restart(fresh);
        }}
      />
    );
  }

  return (
    <KidScreen
      bg="play"
      left={<KidBack to="/child/game" />}
      center={<KidTitle size={26}>Trace</KidTitle>}
      right={<KidLock />}
      scroll
      start
      foot={waiting ? <KidButton label={shapeIndex >= shapes.length - 1 ? 'All done!' : 'Next'} onPress={() => controller.nextShape()} /> : undefined}>
      <View style={{ width: '100%', alignItems: 'center', gap: px(12), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={shapeIndex} total={shapes.length} tint={gameGold} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ alignSelf: 'flex-start', fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`SHAPE ${shapeIndex + 1} OF ${shapes.length}`}
        </Text>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(24), color: gameInk, textAlign: 'center' }}>
          {shape.title}
        </Text>
        <FeedbackLine kind={waiting ? 'yes' : null} />
        <View
          style={{
            width: '100%',
            maxWidth: px(330),
            aspectRatio: 1,
            borderRadius: px(32),
            backgroundColor: '#FFFFFF',
            borderWidth: 5,
            borderColor: '#E8E3F6',
            overflow: 'hidden',
            boxShadow: '0px 18px 36px -24px rgba(89,70,184,0.45)',
          }}>
          <GestureDetector gesture={controller.gesture}>
            <View
              collapsable={false}
              onLayout={(event) => {
                controller.setBox(event.nativeEvent.layout.width, event.nativeEvent.layout.height);
              }}
              style={{ width: '100%', height: '100%' }}>
              <Svg width="100%" height="100%" viewBox={`0 0 ${BOX} ${BOX}`}>
                {shape.strokes.map((stroke, idx) => (
                  <Path
                    key={idx}
                    d={toPath(stroke.points)}
                    stroke={idx < strokeIndex ? '#3A9E86' : '#E3DDD4'}
                    strokeWidth={18}
                    strokeDasharray={idx < strokeIndex ? undefined : '10 14'}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {coveredPath(activeStrokePoints, hits).map((d, idx) => (
                  <Path key={idx} d={d} stroke="#3A9E86" strokeWidth={18} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                ))}
                {ink.length > 1 ? (
                  <Path d={toPath(ink)} stroke={gamePurple} strokeWidth={10} strokeOpacity={0.35} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
              </Svg>
              {shape.strokes.map((stroke, index) => {
                if (index < strokeIndex) return null;
                const current = index === strokeIndex;
                const dot = px(current ? 36 : 26);
                return (
                  <View
                    key={index}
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
              const lineText = shape.strokes[strokeIndex]?.hint || 'Start at the green dot.';
              setNote(lineText);
              speak(lineText);
              setHintedShape(shapeIndex);
            });
          }}
        />
      </View>
    </KidScreen>
  );
}
