import type { PickQuestion } from '@/features/games/lib/game-content';
import {
  COUNT_STOPS,
  countStopByIndex,
  type CountShow,
  type CountStopDef,
  type CountStopRules,
} from '@/features/games/lib/count-with-pip-stops';

/**
 * Pure Count with Pip question generator. No React and no API calls.
 * Each round is freshly shuffled so replaying a stop does not repeat the same order.
 */

export type CountVisual =
  | { kind: 'group'; count: number; show: CountShow; tapCount?: boolean; layout?: 'row' | 'dice' | 'scatter' }
  | { kind: 'ten_frame'; count: number; show: CountShow; emptyHint?: boolean; tapCount?: boolean; frames?: 1 | 2 }
  | { kind: 'quick'; count: number; show: CountShow; hideAfterMs: number; layout?: 'dice' | 'ten_frame' | 'scatter' }
  | { kind: 'number_line'; line: (number | null)[]; max: number }
  | { kind: 'double_ten'; count: number; tapCount?: boolean }
  | { kind: 'baskets'; left: number; right: number; show: CountShow }
  | { kind: 'order'; stones: (number | null)[] }
  | { kind: 'add'; a: number; b: number; show: CountShow; tapCount?: boolean; tenFrame?: boolean }
  | { kind: 'subtract'; a: number; b: number; show: CountShow }
  | { kind: 'missing'; a: number; total: number; show: CountShow }
  | { kind: 'equation'; text: string }
  | { kind: 'share'; total: number; friends: number; show: CountShow }
  | { kind: 'add_sub_20'; a: number; b: number; op: 'add' | 'sub'; show: CountShow };

export type CountQuestion = PickQuestion & {
  stopIndex: number;
  level: number;
  visual: CountVisual;
};

type Rng = () => number;

export const COUNT_GUIDED_SIZE = 2;
export const COUNT_INDEPENDENT_SIZE = 6;
export const COUNT_TEACH_MS = 700;
export const COUNT_TEACH_PROMPT_MS = 2600;

const NUMBER_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
  'Twenty',
];

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function nearbyChoices(answer: number, rng: Rng, level: number, min = 0, max = 20): { id: string; label: string }[] {
  const want = level === 1 ? 2 : 3;
  const pool = new Set<number>([answer]);
  const candidates = shuffle(
    [answer - 2, answer - 1, answer + 1, answer + 2, answer + 3, answer - 3].filter((n) => n >= min && n <= max && n !== answer),
    rng,
  );
  for (const n of candidates) {
    if (pool.size >= want) break;
    pool.add(n);
  }
  let extra = min;
  while (pool.size < want && extra <= max) {
    pool.add(extra);
    extra += 1;
  }
  return shuffle([...pool], rng).map((n) => ({ id: String(n), label: String(n) }));
}

function numberQuestion(
  stop: CountStopDef,
  level: number,
  key: string,
  prompt: string,
  hint: string,
  answer: number,
  visual: CountVisual,
  rng: Rng,
  min = 0,
  max = 20,
): CountQuestion {
  return {
    key,
    prompt,
    hint,
    choices: nearbyChoices(answer, rng, level, min, max),
    answerId: String(answer),
    stopIndex: stop.index,
    level,
    visual,
    look: 'maths',
  };
}

function rulesOf(stop: CountStopDef, rules?: CountStopRules | Record<string, unknown>): CountStopRules {
  return { ...stop.rules, ...((rules ?? {}) as CountStopRules) };
}

export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/** How many objects the child taps during guided counting. 0 means watch, then answer. */
export function countTapTarget(visual: CountVisual): number {
  if (visual.kind === 'group' || visual.kind === 'ten_frame' || visual.kind === 'double_ten') return visual.count;
  if (visual.kind === 'quick') return 0;
  if (visual.kind === 'baskets') return visual.left + visual.right;
  if (visual.kind === 'add') return visual.a + visual.b;
  if (visual.kind === 'subtract') return Math.max(0, visual.a - visual.b);
  if (visual.kind === 'missing') return visual.a;
  if (visual.kind === 'share') return visual.total;
  if (visual.kind === 'add_sub_20') return visual.op === 'add' ? visual.a + visual.b : Math.max(0, visual.a - visual.b);
  if (visual.kind === 'number_line') return visual.line.filter((n) => n != null).length;
  if (visual.kind === 'order') return visual.stones.filter((n) => n != null).length;
  return 0;
}

/** True when the visual itself prints the counted total as a numeral. */
export function countVisualShowsNumeral(visual: CountVisual): boolean {
  if (visual.kind === 'equation') return true;
  if ('show' in visual && visual.show === 'numbers') return true;
  return false;
}

export function countLinePrintsAnswer(visual: CountVisual, answerId: string): boolean {
  const answer = Number(answerId);
  if (visual.kind === 'number_line') return visual.line.includes(answer);
  if (visual.kind === 'order') return visual.stones.includes(answer);
  return false;
}

export function countCardinalitySpeech(visual: CountVisual, answerId: string): string {
  if (visual.kind === 'group' || visual.kind === 'ten_frame' || visual.kind === 'double_ten' || visual.kind === 'quick') {
    return `${numberWord(visual.count)} apples!`;
  }
  if (visual.kind === 'baskets') {
    return `${numberWord(visual.left)} and ${numberWord(visual.right)}!`;
  }
  if (visual.kind === 'add') return `${numberWord(visual.a + visual.b)} altogether!`;
  if (visual.kind === 'subtract') return `${numberWord(visual.a - visual.b)} left!`;
  if (visual.kind === 'missing') return `${numberWord(visual.total - visual.a)} more!`;
  if (visual.kind === 'share') return `${numberWord(visual.total / visual.friends)} each!`;
  if (visual.kind === 'add_sub_20') {
    const total = visual.op === 'add' ? visual.a + visual.b : visual.a - visual.b;
    return `${numberWord(total)}!`;
  }
  if (visual.kind === 'number_line' || visual.kind === 'order') return `${numberWord(Number(answerId))}!`;
  return 'Your turn!';
}

export function countAskSpeech(visual: CountVisual): string {
  if (visual.kind === 'baskets') return 'Which basket has more or fewer apples?';
  if (visual.kind === 'number_line' || visual.kind === 'order') return 'What number is missing?';
  if (visual.kind === 'add') return 'How many apples altogether?';
  if (visual.kind === 'subtract') return 'How many apples are left?';
  if (visual.kind === 'missing') return 'How many more apples are needed?';
  if (visual.kind === 'share') return 'How many apples does each friend get?';
  if (visual.kind === 'add_sub_20') return visual.op === 'add' ? 'How many apples altogether?' : 'How many apples are left?';
  return 'How many apples are there?';
}

function hideMsFor(level: number): number {
  if (level <= 1) return 2400;
  if (level === 2) return 1700;
  return 1200;
}

function friendsFor(level: number): number {
  if (level <= 1) return 2;
  if (level === 2) return 3;
  return 4;
}

export function generateCountQuestion(
  stopIndex: number,
  level: number,
  rules?: CountStopRules | Record<string, unknown>,
  rng: Rng = Math.random,
  usedKeys: Set<string> = new Set(),
  lastKey?: string,
): CountQuestion {
  const stop = countStopByIndex(stopIndex);
  const merged = rulesOf(stop, rules);
  let fallback: CountQuestion | null = null;

  for (let attempt = 0; attempt < 36; attempt += 1) {
    const question = buildQuestion(stop, level, merged, rng);
    if (question.key === lastKey) {
      fallback = fallback ?? question;
      continue;
    }
    if (!usedKeys.has(question.key)) {
      usedKeys.add(question.key);
      return question;
    }
    fallback = fallback ?? question;
  }

  const question = fallback ?? buildQuestion(stop, level, merged, rng);
  usedKeys.add(question.key);
  return question;
}

export function generateCountRound(
  stopIndex: number,
  level: number,
  rules?: CountStopRules | Record<string, unknown>,
  size = 8,
  rng: Rng = Math.random,
): CountQuestion[] {
  const used = new Set<string>();
  const round: CountQuestion[] = [];
  let lastKey: string | undefined;
  for (let i = 0; i < size; i += 1) {
    const question = generateCountQuestion(stopIndex, level, rules, rng, used, lastKey);
    round.push(question);
    lastKey = question.key;
  }
  return round;
}

function isSeedStop(stop: CountStopDef): boolean {
  return COUNT_STOPS.some((row) => row.index === stop.index && row.slug === stop.slug);
}

function maxOf(rules: CountStopRules, fallback: number): number {
  const value = typeof rules.max === 'number' ? rules.max : fallback;
  return Math.max(3, Math.min(20, value));
}

function teachFromOp(stop: CountStopDef, level: number, rules: CountStopRules, rng: Rng): CountQuestion {
  const show: CountShow = 'apples';
  const op = rules.op || stop.rules.op || 'count';
  const max = maxOf(rules, 10);
  if (op === 'subitize') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip look at the apples.', 'Look quickly. Tap the number.', 3, {
      kind: 'quick',
      count: 3,
      show,
      hideAfterMs: rules.hide_after_ms ?? hideMsFor(level),
      layout: 'dice',
    }, rng, 1, Math.min(6, max));
  }
  if (op === 'compare') {
    return {
      key: `teach-${stop.slug}`,
      prompt: 'Watch Pip look at the apples.',
      hint: 'Count the apples in each basket.',
      choices: [
        { id: 'left', label: 'This basket' },
        { id: 'right', label: 'This basket' },
      ],
      answerId: 'right',
      stopIndex: stop.index,
      level,
      visual: { kind: 'baskets', left: 2, right: Math.min(5, max), show },
      look: 'maths',
    };
  }
  if (op === 'order' || op === 'next_prev') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip hop to the next stone.', 'Hop to the next stone. Tap the number.', 3, {
      kind: op === 'next_prev' ? 'number_line' : 'order',
      ...(op === 'next_prev' ? { line: [1, 2, null, 4], max } : { stones: [1, 2, null] }),
    } as CountVisual, rng, 1, max);
  }
  if (op === 'add') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip add the apples.', 'Count them all. Tap the number.', 3, {
      kind: 'add', a: 2, b: 1, show, tapCount: true,
    }, rng, 1, max);
  }
  if (op === 'subtract') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip take some apples away.', 'See which apples leave. Tap the number.', 3, {
      kind: 'subtract', a: 4, b: 1, show,
    }, rng, 0, max);
  }
  if (op === 'missing_addend' || op === 'make_ten') {
    const total = op === 'make_ten' ? 10 : 4;
    const a = op === 'make_ten' ? 6 : 2;
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip find the missing apples.', 'Find the missing apples. Tap the number.', total - a, {
      kind: 'missing', a, total, show,
    }, rng, 1, Math.max(max, total));
  }
  if (op === 'add_sub') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip add the apples.', 'Ten and some more. Tap the number.', 12, {
      kind: 'add_sub_20', a: 10, b: 2, op: 'add', show,
    }, rng, 1, max);
  }
  if (op === 'share') {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip share the apples.', 'Share them equally. Tap the number.', 2, {
      kind: 'share', total: 4, friends: 2, show,
    }, rng, 1, 8);
  }
  const count = Math.min(3, max);
  return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip count the apples.', 'Tap each apple. Then tap the number.', count, {
    kind: max > 10 ? 'double_ten' : max > 5 ? 'ten_frame' : 'group',
    count,
    show,
    tapCount: true,
    layout: 'row',
  } as CountVisual, rng, 1, max);
}

export function countTeachQuestion(
  stopIndex: number,
  level: number,
  rng: Rng = Math.random,
  rules?: CountStopRules | Record<string, unknown>,
): CountQuestion {
  const stop = countStopByIndex(stopIndex);
  const merged = rulesOf(stop, rules);
  if (!isSeedStop(stop)) return teachFromOp(stop, level, merged, rng);
  const show: CountShow = 'apples';
  const index = stop.index;

  if (index === 1) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip count the apples.', 'Tap each apple. Then tap the number.', 3, {
      kind: 'group',
      count: 3,
      show,
      tapCount: true,
      layout: 'row',
    }, rng, 1, 5);
  }
  if (index === 2) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip look at the apples.', 'Look quickly. Tap the number.', 3, {
      kind: 'quick',
      count: 3,
      show,
      hideAfterMs: hideMsFor(level),
      layout: 'dice',
    }, rng, 1, 6);
  }
  if (index === 3) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip count the apples.', 'Tap each apple. Then tap the number.', 5, {
      kind: 'ten_frame',
      count: 5,
      show,
      tapCount: true,
    }, rng, 1, 10);
  }
  if (index === 4) {
    if (level <= 1) {
      return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip count the apples.', 'Ten and some more. Tap the number.', 12, {
        kind: 'double_ten',
        count: 12,
        tapCount: true,
      }, rng, 11, 13);
    }
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip hop to the next stone.', 'Hop along the stones. Tap the number.', 13, {
      kind: 'number_line',
      line: [11, 12, null, 14],
      max: 20,
    }, rng, 11, 20);
  }
  if (index === 5) {
    return {
      key: `teach-${stop.slug}`,
      prompt: 'Watch Pip look at the apples.',
      hint: 'Count the apples in each basket.',
      choices: [
        { id: 'left', label: 'This basket' },
        { id: 'right', label: 'This basket' },
      ],
      answerId: 'right',
      stopIndex: stop.index,
      level,
      visual: { kind: 'baskets', left: 2, right: 5, show },
      look: 'maths',
    };
  }
  if (index === 6) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip hop to the next stone.', 'Hop to the next stone. Tap the number.', 3, {
      kind: 'order',
      stones: [1, 2, null],
    }, rng, 1, 5);
  }
  if (index === 7) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip add the apples.', 'Count them all. Tap the number.', 3, {
      kind: 'add',
      a: 2,
      b: 1,
      show,
      tapCount: true,
    }, rng, 1, 5);
  }
  if (index === 8) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip take some apples away.', 'See which apples leave. Tap the number.', 3, {
      kind: 'subtract',
      a: 4,
      b: 1,
      show,
    }, rng, 0, 5);
  }
  if (index === 9) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip find the missing apples.', 'Find the missing apples. Tap the number.', 2, {
      kind: 'missing',
      a: 2,
      total: 4,
      show,
    }, rng, 1, 5);
  }
  if (index === 10) {
    return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip add the apples.', 'Ten and some more. Tap the number.', 12, {
      kind: 'add_sub_20',
      a: 10,
      b: 2,
      op: 'add',
      show,
    }, rng, 1, 15);
  }
  return numberQuestion(stop, level, `teach-${stop.slug}`, 'Watch Pip share the apples.', 'Share them equally. Tap the number.', 2, {
    kind: 'share',
    total: 4,
    friends: 2,
    show,
  }, rng, 1, 8);
}

function buildFromOp(stop: CountStopDef, level: number, rules: CountStopRules, rng: Rng): CountQuestion {
  const show: CountShow = 'apples';
  const op = rules.op || stop.rules.op || 'count';
  const max = maxOf(rules, 10);
  if (op === 'subitize') {
    const count = level === 1 ? randInt(rng, 1, Math.min(3, max)) : randInt(rng, 1, Math.min(max, 6));
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}`, 'How many apples are there?', 'Look quickly. Tap the number.', count, {
      kind: 'quick',
      count,
      show: level === 3 ? 'dots' : 'apples',
      hideAfterMs: rules.hide_after_ms ?? hideMsFor(level),
      layout: count > 5 ? 'ten_frame' : 'dice',
    }, rng, 1, Math.min(max, 6));
  }
  if (op === 'compare') {
    const diff = level === 1 ? randInt(rng, 2, 3) : level === 2 ? 2 : 1;
    let left = randInt(rng, 1, Math.max(1, max - diff));
    let right = Math.min(max, left + diff);
    if (rng() < 0.5) [left, right] = [right, left];
    const askMore = level === 1 ? true : rng() < 0.5;
    const word = askMore ? 'more' : 'fewer';
    const answer = askMore ? (left > right ? 'left' : 'right') : left < right ? 'left' : 'right';
    return {
      key: `${stop.slug}-l${level}-${word}-${left}v${right}`,
      prompt: `Which basket has ${word} apples?`,
      hint: 'Count the apples in each basket.',
      choices: [
        { id: 'left', label: 'This basket' },
        { id: 'right', label: 'This basket' },
      ],
      answerId: answer,
      stopIndex: stop.index,
      level,
      visual: { kind: 'baskets', left, right, show },
      look: 'maths',
    };
  }
  if (op === 'order' || op === 'next_prev') {
    const start = randInt(rng, 1, Math.max(1, max - 2));
    const stones = [start, start + 1, null];
    if (op === 'next_prev') {
      return numberQuestion(stop, level, `${stop.slug}-l${level}-gap-${start}`, 'What number is missing?', 'Hop along the stones. Tap the number.', start + 2, {
        kind: 'number_line',
        line: stones,
        max,
      }, rng, 1, max);
    }
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${start}`, 'What comes next?', 'Hop to the next stone. Tap the number.', start + 2, {
      kind: 'order',
      stones,
    }, rng, 1, max);
  }
  if (op === 'add') {
    const a = randInt(rng, 1, Math.max(1, max - 1));
    const b = randInt(rng, 1, Math.max(1, max - a));
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Count them all. Tap the number.', a + b, {
      kind: 'add', a, b, show, tapCount: true, tenFrame: level === 3,
    }, rng, 1, max);
  }
  if (op === 'subtract') {
    const a = randInt(rng, 2, max);
    const b = randInt(rng, 1, a - 1);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}-${b}`, `${a} take away ${b}. How many are left?`, 'See which apples leave. Tap the number.', a - b, {
      kind: 'subtract', a, b, show,
    }, rng, 0, max);
  }
  if (op === 'missing_addend' || op === 'make_ten') {
    const total = op === 'make_ten' ? 10 : randInt(rng, 3, max);
    const a = randInt(rng, 1, total - 1);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+?=${total}`, op === 'make_ten' ? 'How many more to make 10?' : 'How many more apples are needed?', 'Find the missing apples. Tap the number.', total - a, {
      kind: 'missing', a, total, show,
    }, rng, 1, Math.max(max, total));
  }
  if (op === 'add_sub') {
    const add = level < 3 || rng() < 0.5;
    if (add) {
      const a = randInt(rng, 1, Math.max(1, max - 1));
      const b = randInt(rng, 1, Math.max(1, max - a));
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Count across. Tap the number.', a + b, {
        kind: 'add_sub_20', a, b, op: 'add', show,
      }, rng, 1, max);
    }
    const a = randInt(rng, 2, max);
    const b = randInt(rng, 1, a - 1);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}-${b}`, `${a} take away ${b}. How many are left?`, 'Take some away. Tap the number.', a - b, {
      kind: 'add_sub_20', a, b, op: 'sub', show,
    }, rng, 0, max);
  }
  if (op === 'share') {
    const friends = friendsFor(level);
    const each = randInt(rng, 1, Math.max(1, Math.floor(max / friends)));
    const total = each * friends;
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${total}/${friends}`, `Share ${total} apples equally. How many does each friend get?`, 'Share them equally. Tap the number.', each, {
      kind: 'share', total, friends, show,
    }, rng, 1, Math.max(each, 8));
  }
  const count = level === 1 ? randInt(rng, 1, Math.min(3, max)) : level === 2 ? randInt(rng, 2, Math.min(5, max)) : randInt(rng, 3, max);
  const layout = level === 1 ? 'row' : level === 2 ? 'dice' : 'scatter';
  if (max > 10) {
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}`, 'How many apples are there?', 'Ten and some more. Tap the number.', count, {
      kind: 'double_ten',
      count,
      tapCount: true,
    }, rng, 1, max);
  }
  if (max > 5) {
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}`, 'How many apples are there?', 'Tap each apple. Then tap the number.', count, {
      kind: 'ten_frame',
      count,
      show,
      tapCount: true,
    }, rng, 1, max);
  }
  return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}-${layout}`, 'How many apples are there?', 'Tap each apple. Then tap the number.', count, {
    kind: 'group',
    count,
    show,
    tapCount: true,
    layout,
  }, rng, 1, max);
}

function buildQuestion(stop: CountStopDef, level: number, rules: CountStopRules, rng: Rng): CountQuestion {
  if (!isSeedStop(stop)) return buildFromOp(stop, level, rules, rng);
  const show: CountShow = 'apples';
  const index = stop.index;
  void rules;

  if (index === 1) {
    const count = level === 1 ? randInt(rng, 1, 3) : level === 2 ? randInt(rng, 2, 5) : randInt(rng, 3, 5);
    const layout = level === 1 ? 'row' : level === 2 ? (rng() < 0.5 ? 'row' : 'dice') : 'scatter';
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}-${layout}`, 'How many apples are there?', 'Tap each apple. Then tap the number.', count, {
      kind: 'group',
      count,
      show,
      tapCount: true,
      layout,
    }, rng, 1, 5);
  }

  if (index === 2) {
    const count = level === 1 ? randInt(rng, 1, 3) : level === 2 ? randInt(rng, 1, 5) : randInt(rng, 2, 6);
    const layout = level === 1 ? 'dice' : level === 2 ? (count > 5 ? 'ten_frame' : rng() < 0.5 ? 'dice' : 'ten_frame') : 'scatter';
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}-${layout}`, 'How many apples are there?', 'Look quickly. Tap the number.', count, {
      kind: 'quick',
      count,
      show: level === 3 && rng() < 0.5 ? 'dots' : 'apples',
      hideAfterMs: hideMsFor(level),
      layout,
    }, rng, 1, 6);
  }

  if (index === 3) {
    const count = level === 1 ? randInt(rng, 4, 6) : level === 2 ? randInt(rng, 5, 8) : randInt(rng, 6, 10);
    if (level === 3 && rng() < 0.4) {
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}-scatter`, 'How many apples are there?', 'Tap each apple. Then tap the number.', count, {
        kind: 'group',
        count,
        show,
        tapCount: true,
        layout: 'scatter',
      }, rng, 1, 10);
    }
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}`, 'How many apples are there?', 'Tap each apple. Then tap the number.', count, {
      kind: 'ten_frame',
      count,
      show,
      tapCount: true,
    }, rng, 1, 10);
  }

  if (index === 4) {
    if (level === 1) {
      const count = randInt(rng, 11, 13);
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${count}`, 'How many apples are there?', 'Ten and some more. Tap the number.', count, {
        kind: 'double_ten',
        count,
        tapCount: true,
      }, rng, 11, 13);
    }
    const min = level === 2 ? 11 : 14;
    const max = level === 2 ? 16 : 20;
    const start = randInt(rng, min, max - 3);
    const gapAt = randInt(rng, 1, 2);
    const line = [start, start + 1, start + 2, start + 3].map((n, i) => (i === gapAt ? null : n));
    const answer = start + gapAt;
    return numberQuestion(stop, level, `${stop.slug}-l${level}-gap-${start}-${gapAt}`, 'What number is missing?', 'Hop along the stones. Tap the number.', answer, {
      kind: 'number_line',
      line,
      max: 20,
    }, rng, min, max);
  }

  if (index === 5) {
    const max = level === 1 ? 6 : level === 2 ? 10 : 12;
    const min = level === 3 ? 1 : 1;
    const diff = level === 1 ? randInt(rng, 3, 4) : level === 2 ? 2 : 1;
    let left = randInt(rng, min, max - diff);
    let right = left + diff;
    if (rng() < 0.5) [left, right] = [right, left];
    const askMore = level === 1 ? true : rng() < 0.5;
    const word = askMore ? 'more' : 'fewer';
    const answer = askMore ? (left > right ? 'left' : 'right') : left < right ? 'left' : 'right';
    return {
      key: `${stop.slug}-l${level}-${word}-${left}v${right}`,
      prompt: `Which basket has ${word} apples?`,
      hint: 'Count the apples in each basket.',
      choices: [
        { id: 'left', label: 'This basket' },
        { id: 'right', label: 'This basket' },
      ],
      answerId: answer,
      stopIndex: stop.index,
      level,
      visual: { kind: 'baskets', left, right, show },
      look: 'maths',
    };
  }

  if (index === 6) {
    if (level === 1) {
      const start = randInt(rng, 1, 3);
      const stones = [start, start + 1, null];
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${start}`, 'What comes next?', 'Hop to the next stone. Tap the number.', start + 2, {
        kind: 'order',
        stones,
      }, rng, 1, 5);
    }
    if (level === 2) {
      const start = randInt(rng, 1, 8);
      const stones = [start, null, start + 2];
      return numberQuestion(stop, level, `${stop.slug}-l${level}-mid-${start + 1}`, 'What number is missing?', 'Find the missing stone. Tap the number.', start + 1, {
        kind: 'order',
        stones,
      }, rng, 1, 10);
    }
    if (rng() < 0.5) {
      const start = randInt(rng, 12, 20);
      const stones = [start, start - 1, null];
      return numberQuestion(stop, level, `${stop.slug}-l${level}-back-${start - 2}`, 'What comes next?', 'Count back. Tap the number.', start - 2, {
        kind: 'order',
        stones,
      }, rng, 8, 20);
    }
    const start = randInt(rng, 10, 17);
    const gapAt = randInt(rng, 1, 2);
    const stones = [start, start + 1, start + 2, start + 3].map((n, i) => (i === gapAt ? null : n));
    return numberQuestion(stop, level, `${stop.slug}-l${level}-up-${start}-${gapAt}`, 'What number is missing?', 'Find the missing stone. Tap the number.', start + gapAt, {
      kind: 'order',
      stones,
    }, rng, 10, 20);
  }

  if (index === 7) {
    const max = level === 1 ? 5 : level === 2 ? 8 : 10;
    const a = randInt(rng, 1, max - 1);
    const b = randInt(rng, 1, max - a);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Count them all. Tap the number.', a + b, {
      kind: 'add',
      a,
      b,
      show,
      tapCount: true,
      tenFrame: level === 3,
    }, rng, 1, max);
  }

  if (index === 8) {
    const max = level === 1 ? 5 : level === 2 ? 8 : 10;
    const a = randInt(rng, 2, max);
    const b = randInt(rng, 1, a - 1);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}-${b}`, `${a} take away ${b}. How many are left?`, 'See which apples leave. Tap the number.', a - b, {
      kind: 'subtract',
      a,
      b,
      show,
    }, rng, 0, max);
  }

  if (index === 9) {
    const max = level === 1 ? 5 : level === 2 ? 8 : 10;
    const total = randInt(rng, 3, max);
    const a = randInt(rng, 1, total - 1);
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+?=${total}`, 'How many more apples are needed?', 'Find the missing apples. Tap the number.', total - a, {
      kind: 'missing',
      a,
      total,
      show,
    }, rng, 1, max);
  }

  if (index === 10) {
    if (level === 1) {
      const a = randInt(rng, 10, 12);
      const b = randInt(rng, 1, Math.min(3, 15 - a));
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Ten and some more. Tap the number.', a + b, {
        kind: 'add_sub_20',
        a,
        b,
        op: 'add',
        show,
      }, rng, 1, 15);
    }
    if (level === 2) {
      const a = randInt(rng, 6, 9);
      const b = randInt(rng, 11 - a, Math.min(6, 20 - a));
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Count across ten. Tap the number.', a + b, {
        kind: 'add_sub_20',
        a,
        b,
        op: 'add',
        show,
      }, rng, 1, 20);
    }
    const add = rng() < 0.5;
    if (add) {
      const a = randInt(rng, 5, 12);
      const b = randInt(rng, 2, Math.min(8, 20 - a));
      return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}+${b}`, `${a} and ${b} more. How many altogether?`, 'Count across ten. Tap the number.', a + b, {
        kind: 'add_sub_20',
        a,
        b,
        op: 'add',
        show,
      }, rng, 1, 20);
    }
    const a = randInt(rng, 12, 20);
    const b = randInt(rng, 2, Math.min(6, a - 1));
    return numberQuestion(stop, level, `${stop.slug}-l${level}-${a}-${b}`, `${a} take away ${b}. How many are left?`, 'Take some away. Tap the number.', a - b, {
      kind: 'add_sub_20',
      a,
      b,
      op: 'sub',
      show,
    }, rng, 0, 20);
  }

  const friends = friendsFor(level);
  const totals =
    level === 1 ? [4, 6, 8] : level === 2 ? [6, 9, 12] : [8, 12, 16];
  const total = totals[randInt(rng, 0, totals.length - 1)] ?? friends * 2;
  const each = total / friends;
  return numberQuestion(stop, level, `${stop.slug}-l${level}-${total}/${friends}`, `Share ${total} apples equally. How many does each friend get?`, 'Share them equally. Tap the number.', each, {
    kind: 'share',
    total,
    friends,
    show,
  }, rng, 1, 8);
}
