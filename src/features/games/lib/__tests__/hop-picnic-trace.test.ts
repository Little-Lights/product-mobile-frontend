import { isPickQuestion, localGameContent } from '@/features/games/lib/game-content';
import { numberStrokes } from '@/features/games/lib/stroke-paths';
import { buildPlayRound, newSessionSeed, questionFingerprint } from '@/features/games/lib/session-round';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const hop = localGameContent('number-hop');
if (!hop) fail('Missing number-hop');
assert(hop.roundSize === 8, 'number-hop round size 8');
for (const stop of hop.stops) {
  assert(stop.questions.length >= 8, `number-hop L${stop.level} needs 8 unique hops`);
  for (const question of stop.questions) {
    if (!isPickQuestion(question) || question.scene?.kind !== 'hop') fail('hop scene missing');
    const { start, hop: delta, land, stones } = question.scene;
    assert(land === start + delta, 'hop land mismatch');
    assert(stones.length >= 6 && stones.length <= 7, `meadow should have 6-7 stones, got ${stones.length}`);
    assert(stones.includes(start) && stones.includes(land), 'meadow missing start or land');
    if (stop.level === 1) {
      assert(delta === 1, 'L1 hops forward +1');
      assert(start >= 1 && land <= 9, 'L1 stays on small numbers');
    } else if (stop.level === 2) {
      assert([1, 2, -1].includes(delta), `L2 hop ${delta}`);
      assert(start >= 1 && start <= 10 && land >= 1 && land <= 10, 'L2 within 1-10');
    } else {
      assert([2, 3, -2, -3].includes(delta), `L3 hop ${delta}`);
      assert(start >= 1 && start <= 20 && land >= 1 && land <= 20, 'L3 within 1-20');
    }
    assert(!question.hint.includes(String(land)), 'hop hint said the answer');
  }
}
for (const level of [1, 2, 3]) {
  for (let session = 0; session < 40; session += 1) {
    const round = buildPlayRound(hop, level, newSessionSeed(), []);
    assert(round.length === 8, `hop L${level} round ${round.length}`);
    const prints = round.map((row) => questionFingerprint(row.q));
    assert(new Set(prints).size === prints.length, `hop L${level} duplicate`);
  }
}

const picnic = localGameContent('pips-picnic');
if (!picnic) fail('Missing pips-picnic');
assert(picnic.roundSize === 8, 'picnic round size 8');
const picnicPrints = new Set<string>();
const treats = new Set<string>();
for (const stop of picnic.stops) {
  for (const question of stop.questions) {
    picnicPrints.add(questionFingerprint(question));
    if (!isPickQuestion(question) || question.scene?.kind !== 'picnic') fail('picnic scene missing');
    treats.add(question.scene.treat);
    if (stop.level === 1) {
      assert(question.scene.mode === 'count', 'L1 picnic counts treats');
      assert(question.scene.count >= 2 && question.scene.count <= 6, 'L1 picnic count 2-6');
    } else if (stop.level === 2) {
      assert(question.scene.mode === 'add', 'L2 picnic adds plates');
      assert((question.scene.a ?? 0) + (question.scene.b ?? 0) === question.scene.count, 'L2 sum');
      assert(question.scene.count <= 10, 'L2 sums up to 10');
    } else {
      assert(question.scene.mode === 'take' || question.scene.mode === 'share', 'L3 picnic stories');
      assert(question.scene.count <= 12, 'L3 picnic up to 12');
    }
  }
}
assert(picnicPrints.size >= 24, `picnic only ${picnicPrints.size} unique scenarios`);
assert(['apple', 'pear', 'berries', 'carrot', 'sandwich', 'milk'].every((treat) => treats.has(treat)), 'picnic missing a treat');
for (const level of [1, 2, 3]) {
  const round = buildPlayRound(picnic, level, newSessionSeed(), []);
  assert(round.length === 8, `picnic L${level} round ${round.length}`);
}

const trace = localGameContent('trace-numbers');
if (!trace) fail('Missing trace-numbers');
assert(trace.roundSize === 8, 'trace-numbers round size 8');
const levelValues = {
  1: [1, 2, 3, 4],
  2: [4, 5, 6, 7],
  3: [7, 8, 9, 10],
};
for (const stop of trace.stops) {
  const values = stop.questions.map((question) => (isPickQuestion(question) ? Number(question.answerId) : 0));
  const want = levelValues[stop.level as 1 | 2 | 3];
  assert(want.every((value) => values.includes(value)) && values.length === want.length, `trace L${stop.level} values`);
}
for (const level of [1, 2, 3]) {
  for (let session = 0; session < 40; session += 1) {
    const round = buildPlayRound(trace, level, newSessionSeed(), []);
    assert(round.length === 8, `trace L${level} round ${round.length}`);
    const ids = round.map((row) => (isPickQuestion(row.q) ? row.q.answerId : row.q.key));
    for (let i = 1; i < ids.length; i += 1) {
      assert(ids[i] !== ids[i - 1], `trace L${level} immediate repeat`);
    }
  }
}

for (const digit of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']) {
  const strokes = numberStrokes(digit);
  assert(strokes.length >= 1, `${digit} has no strokes`);
  if (digit === '4' || digit === '5' || digit === '10') assert(strokes.length >= 2, `${digit} needs 2 strokes`);
  for (const stroke of strokes) {
    for (const point of stroke) {
      assert(point.x >= 0.05 && point.x <= 0.95 && point.y >= 0.05 && point.y <= 0.95, `${digit} waypoint out of range`);
    }
  }
}

console.log('hop picnic trace ok');
