import { isOrderQuestion, isPairsQuestion, isPickQuestion, isTraceQuestion, localGameContent } from '@/features/games/lib/game-content';
import { buildPlayRound, newSessionSeed, questionFingerprint } from '@/features/games/lib/session-round';
import { PREWRITING, SHAPES } from '@/features/games/lib/stroke-paths';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

function poolSize(slug: string, level: number): number {
  const content = localGameContent(slug);
  if (!content) fail(`Missing ${slug}`);
  return content.stops.find((stop) => stop.level === level)?.questions.length ?? 0;
}

const shape = localGameContent('shape-match');
if (!shape) fail('Missing shape-match');
assert(shape.roundSize === 8, 'shape-match round 8');
const shapeItems = new Set<string>();
for (const stop of shape.stops) {
  assert(stop.questions.length >= 8, `shape L${stop.level} pool`);
  for (const question of stop.questions) {
    if (!isPickQuestion(question)) fail('shape question');
    shapeItems.add(question.answerId);
    if (question.hero) shapeItems.add(question.prompt);
    assert(question.choices.every((choice) => choice.art), 'shape choices need pictures');
    if (stop.level === 1) assert(question.choices.length === 2, 'shape L1 2 choices');
    if (stop.level === 3) assert(question.choices.length === 4, 'shape L3 4 choices');
  }
}
assert(shapeItems.size >= 18, `shape-match only ${shapeItems.size} items`);

const size = localGameContent('smallest-to-biggest');
if (!size) fail('Missing smallest-to-biggest');
const sizePrints = new Set<string>();
for (const stop of size.stops) {
  assert(stop.questions.length >= 18, `size L${stop.level} needs 18 unique sets`);
  for (const question of stop.questions) {
    if (!isOrderQuestion(question)) fail('size order');
    sizePrints.add(questionFingerprint(question));
    if (stop.level === 1) {
      assert(question.choices.length === 3, 'size L1 three objects');
      assert(question.choices.every((choice) => choice.art && choice.artSize), 'size L1 scaled art');
    }
    if (stop.level === 2) {
      assert(question.choices.length === 3, 'size L2 three numbers');
      assert(question.order.every((id) => Number(id) >= 1 && Number(id) <= 10), 'size L2 1-10');
    }
    if (stop.level === 3) {
      assert(question.choices.length === 4, 'size L3 four numbers');
      assert(question.speak?.includes('smallest') || question.speak?.includes('biggest'), 'size L3 spoken direction');
    }
  }
}
assert(sizePrints.size >= 18, `size unique ${sizePrints.size}`);

const trace = localGameContent('trace-shapes');
if (!trace) fail('Missing trace-shapes');
const traceIds = new Set<string>();
for (const stop of trace.stops) {
  assert(stop.questions.length >= 8, `trace-shapes L${stop.level} pool`);
  for (const question of stop.questions) {
    if (!isTraceQuestion(question)) fail('trace shape');
    traceIds.add(question.letter);
    if (stop.level === 1) assert(question.guide === 'full', 'trace L1 full');
    if (stop.level === 2) assert(question.guide === 'light', 'trace L2 light');
    if (stop.level === 3) assert(question.guide === 'minimal', 'trace L3 minimal');
    for (const stroke of question.strokes ?? [question.path]) {
      for (const point of stroke) {
        assert(point.x >= 0.05 && point.x <= 0.95 && point.y >= 0.05 && point.y <= 0.95, `${question.letter} waypoint`);
      }
    }
  }
}
assert(traceIds.size >= 11, `trace-shapes unique ${traceIds.size}`);
for (const id of ['circle', 'square', 'triangle', 'rectangle', 'star', 'heart']) assert(SHAPES[id], `missing shape path ${id}`);
for (const id of ['straight', 'wavy', 'curvy', 'diagonal', 'zigzag']) assert(PREWRITING[id], `missing line ${id}`);

const memory = localGameContent('memory-garden');
if (!memory) fail('Missing memory-garden');
assert(memory.roundSize === 1, 'memory round is one board');
const themes = new Set<string>();
for (const stop of memory.stops) {
  const want = stop.level === 1 ? 4 : stop.level === 2 ? 12 : 16;
  for (const question of stop.questions) {
    if (!isPairsQuestion(question)) fail('memory pairs');
    assert(question.cards.length === want, `memory L${stop.level} cards ${question.cards.length}`);
    if (question.theme) themes.add(question.theme);
    assert(question.cards.every((card) => card.art && card.label), 'memory card art and label');
  }
}
assert(themes.size >= 5, `memory themes ${themes.size}`);

const float = localGameContent('float-or-sink');
if (!float) fail('Missing float-or-sink');
const floatItems = new Set<string>();
for (const stop of float.stops) {
  assert(stop.questions.length >= 8, `float L${stop.level} pool`);
  for (const question of stop.questions) {
    if (!isPickQuestion(question)) fail('float pick');
    if (question.floatItem) floatItems.add(question.floatItem.id);
    if (stop.level === 1) {
      assert(question.choices.length === 2, 'float L1 Float/Sink');
      assert(question.answerId === 'float' || question.answerId === 'sink', 'float L1 answer');
    }
    if (stop.level === 2) assert(question.prompt === 'Which picture floats?', 'float L2 prompt');
    if (stop.level >= 2) assert(question.choices.length >= 3, 'float L2/L3 choices');
  }
}
assert(floatItems.size >= 18, `float items ${floatItems.size}`);

const next = localGameContent('what-comes-next');
if (!next) fail('Missing what-comes-next');
for (const stop of next.stops) {
  assert(stop.questions.length >= 8, `next L${stop.level} pool`);
  for (const question of stop.questions) {
    if (!isPickQuestion(question)) fail('next pick');
    assert(question.sequence && question.sequence[question.sequence.length - 1] == null, 'next needs glowing ?');
    if (stop.level === 3) assert(question.choices.length === 4, 'next L3 4 choices');
  }
}

for (const slug of ['shape-match', 'smallest-to-biggest', 'trace-shapes', 'float-or-sink', 'what-comes-next']) {
  const content = localGameContent(slug);
  if (!content) fail(`Missing ${slug}`);
  for (const level of [1, 2, 3]) {
    assert(poolSize(slug, level) >= 8, `${slug} L${level} pool`);
    const round = buildPlayRound(content, level, newSessionSeed(), []);
    assert(round.length === 8, `${slug} L${level} round ${round.length}`);
    const prints = round.map((row) => questionFingerprint(row.q));
    assert(new Set(prints).size === prints.length, `${slug} L${level} duplicate`);
  }
}

console.log('shapes-memory-float ok');
