import { isMazeQuestion, isOrderQuestion, isPickQuestion, isTraceQuestion, localGameContent } from '@/features/games/lib/game-content';
import { bfsPath, canWalk, generateMaze } from '@/features/games/lib/maze-generator';
import { letterStrokes, numberStrokes, PREWRITING, SHAPES } from '@/features/games/lib/stroke-paths';
import { buildPlayRound, newSessionSeed, questionFingerprint } from '@/features/games/lib/session-round';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

for (const size of [5, 7, 9]) {
  for (let i = 0; i < 30; i += 1) {
    const maze = generateMaze(size, (size * 100 + i * 17 + 3) >>> 0);
    const path = bfsPath(maze.start, maze.goal, (from, to) => {
      const wall = maze.walls.find((row) => row.x === from.x && row.y === from.y);
      if (!wall) return false;
      if (to.y === from.y - 1) return !wall.n;
      if (to.x === from.x + 1) return !wall.e;
      if (to.y === from.y + 1) return !wall.s;
      if (to.x === from.x - 1) return !wall.w;
      return false;
    }, size);
    assert(path.length > 0, `${size}x${size} maze ${i} is not solvable`);
    assert(path.length >= size, `${size}x${size} maze ${i} path ${path.length} < ${size}`);
  }
}

const mazeContent = localGameContent('pips-maze');
if (!mazeContent) fail('Missing pips-maze');
for (const stop of mazeContent.stops) {
  for (const question of stop.questions) {
    if (!isMazeQuestion(question)) fail('maze question missing');
    const path = bfsPath(question.start, question.goal, (from, to) => canWalk(question, from, to), question.cols);
    assert(path.length >= question.cols, `play maze path ${path.length}`);
  }
}

function checkStrokes(label: string, strokes: { x: number; y: number }[][], minStrokes = 1) {
  assert(strokes.length >= minStrokes, `${label} needs ${minStrokes} strokes, got ${strokes.length}`);
  for (const stroke of strokes) {
    assert(stroke.length >= 1, `${label} empty stroke`);
    for (const point of stroke) {
      assert(point.x >= 0.05 && point.x <= 0.95 && point.y >= 0.05 && point.y <= 0.95, `${label} waypoint out of range`);
    }
  }
}

for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const min = ['A', 'E', 'F', 'H', 'T'].includes(letter) ? 2 : 1;
  checkStrokes(letter, letterStrokes(letter), min);
}
for (const letter of 'abcdefghijklmnopqrstuvwxyz') checkStrokes(letter, letterStrokes(letter), ['i', 'j', 't', 'f'].includes(letter) ? 2 : 1);
for (const digit of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']) {
  checkStrokes(digit, numberStrokes(digit), ['4', '5'].includes(digit) ? 2 : 1);
}
for (const [id, strokes] of Object.entries(SHAPES)) checkStrokes(id, strokes);
for (const [id, strokes] of Object.entries(PREWRITING)) checkStrokes(id, strokes);

const SLUGS = ['build-a-word', 'trace', 'letter-sounds', 'first-words', 'guess', 'pips-maze', 'rhyme-time'];
for (const slug of SLUGS) {
  const content = localGameContent(slug);
  if (!content) fail(`Missing ${slug}`);
  assert(content.roundSize === 8, `${slug} round size ${content.roundSize}`);
  const prints = new Set<string>();
  for (const stop of content.stops) {
    assert(stop.questions.length >= 8, `${slug} L${stop.level} pool ${stop.questions.length}`);
    for (const question of stop.questions) prints.add(questionFingerprint(question));
  }
  assert(prints.size >= 12, `${slug} only ${prints.size} unique`);
  for (const level of [1, 2, 3]) {
    for (let session = 0; session < 20; session += 1) {
      const round = buildPlayRound(content, level, newSessionSeed(), []);
      assert(round.length === 8, `${slug} L${level} round ${round.length}`);
      const roundPrints = round.map((row) => questionFingerprint(row.q));
      assert(new Set(roundPrints).size === roundPrints.length, `${slug} L${level} duplicate in round`);
    }
  }
}

const build = localGameContent('build-a-word');
if (!build) fail('Missing build-a-word');
for (const stop of build.stops) {
  for (const question of stop.questions) {
    if (!isOrderQuestion(question) || !question.word) fail('build question missing word');
    if (stop.level === 1) {
      assert(question.word.length === 3, 'L1 CVC');
      assert(question.choices.length === 3, 'L1 exact 3 tiles');
    }
    if (stop.level === 2) assert(question.choices.length === 4, 'L2 extra tile');
    if (stop.level === 3) {
      assert(question.word.length === 4, 'L3 4-letter');
      assert(question.choices.length === 5, 'L3 extra tile');
    }
  }
}

const trace = localGameContent('trace');
if (!trace) fail('Missing trace');
const letters = new Set<string>();
for (const stop of trace.stops) {
  for (const question of stop.questions) {
    if (!isTraceQuestion(question)) fail('trace question');
    letters.add(question.letter);
    if (stop.level === 1) assert(question.guide === 'full', 'L1 full guides');
    if (stop.level === 2) assert(question.guide === 'light', 'L2 light guides');
  }
}
for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') assert(letters.has(letter), `missing ${letter}`);
for (const letter of 'abcdefghijklmnopqrstuvwxyz') assert(letters.has(letter), `missing ${letter}`);

const sounds = localGameContent('letter-sounds');
if (!sounds) fail('Missing letter-sounds');
const soundLetters = new Set<string>();
for (const stop of sounds.stops) {
  for (const question of stop.questions) {
    if (!isPickQuestion(question)) fail('sounds pick');
    if (stop.level < 3) {
      assert(question.choices.every((choice) => choice.art), 'letter sounds need pictures');
    }
  }
  if (stop.level === 2) {
    for (const question of stop.questions) {
      if (isPickQuestion(question)) soundLetters.add(question.speak ?? '');
    }
  }
}
assert(sounds.stops[1]?.questions.length === 26, `L2 letter sounds ${sounds.stops[1]?.questions.length}`);

console.log('maze-trace-build ok');
