import { applyCountAdaptive, emptyCountProgress } from '@/features/games/lib/count-adaptive';
import {
  countLinePrintsAnswer,
  countVisualShowsNumeral,
  generateCountQuestion,
} from '@/features/games/lib/count-with-pip-generator';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const start = { ...emptyCountProgress(), current_stop: 1, current_level: 3, correct_streak: 0 };
let progress = start;
let opened: number | null = null;
for (let i = 0; i < 3; i += 1) {
  const result = applyCountAdaptive(progress, true);
  progress = result.progress;
  opened = result.stop_opened;
}
assert(progress.current_stop === 2, `L3 3-in-a-row should advance current_stop 1 -> 2, got ${progress.current_stop}`);
assert(opened === 2, `L3 3-in-a-row should set stop_opened = 2, got ${opened}`);

for (const stop of [1, 2, 3]) {
  for (const level of [1, 2, 3]) {
    for (let i = 0; i < 24; i += 1) {
      const question = generateCountQuestion(stop, level);
      assert(!countVisualShowsNumeral(question.visual), `Stop ${stop} L${level} rendered a numeral visual`);
      assert(question.visual.kind !== 'equation', `Stop ${stop} used an equation numeral visual`);
      if ('show' in question.visual) {
        assert(question.visual.show !== 'numbers', `Stop ${stop} L${level} show=numbers`);
      }
    }
  }
}

for (const level of [2, 3]) {
  for (let i = 0; i < 24; i += 1) {
    const question = generateCountQuestion(4, level);
    assert(question.visual.kind === 'number_line', `Stop 4 L${level} should use a number line`);
    assert(question.visual.kind === 'number_line' && question.visual.line.includes(null), 'Stop 4 number line must hide a stone');
    assert(!countLinePrintsAnswer(question.visual, question.answerId), 'Stop 4 printed the answer on the number line');
  }
}

for (let i = 0; i < 16; i += 1) {
  const l1 = generateCountQuestion(11, 1);
  const l2 = generateCountQuestion(11, 2);
  const l3 = generateCountQuestion(11, 3);
  assert(l1.visual.kind === 'share' && l1.visual.friends === 2, 'Stop 11 L1 must share with 2 friends');
  assert(l2.visual.kind === 'share' && l2.visual.friends === 3, 'Stop 11 L2 must share with 3 friends');
  assert(l3.visual.kind === 'share' && l3.visual.friends === 4, 'Stop 11 L3 must share with 4 friends');
}

const used = new Set<string>();
let last: string | undefined;
for (let i = 0; i < 8; i += 1) {
  const question = generateCountQuestion(1, 2, undefined, Math.random, used, last);
  assert(question.key !== last, 'Count questions repeated back-to-back');
  last = question.key;
}

console.log('count with pip ok');
