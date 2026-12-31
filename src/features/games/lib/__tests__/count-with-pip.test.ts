import { applyCountAdaptive, emptyCountProgress } from '@/features/games/lib/count-adaptive';
import {
  countLinePrintsAnswer,
  countTeachQuestion,
  countVisualShowsNumeral,
  generateCountQuestion,
} from '@/features/games/lib/count-with-pip-generator';
import { countStopByIndex, rememberCountStops } from '@/features/games/lib/count-with-pip-stops';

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

rememberCountStops([
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((index) => {
    const stop = countStopByIndex(index);
    return { index: stop.index, slug: stop.slug, title: stop.title, parent_description: stop.parent_description, levels: stop.levels, rules: { ...stop.rules } };
  }),
  { index: 12, slug: 'count-8', title: 'Count to 8', parent_description: 'Counts apples up to 8', levels: 3, rules: { op: 'count', max: 8, show: ['apples', 'dots', 'numbers'] } },
]);
assert(countStopByIndex(12).title === 'Count to 8', 'Published stop 12 should keep its title');
assert(countStopByIndex(12).index === 12, 'Unknown published stops must not fall back to stop 1');

for (const level of [1, 2, 3]) {
  for (let i = 0; i < 16; i += 1) {
    const question = generateCountQuestion(12, level, { op: 'count', max: 8 });
    assert(question.stopIndex === 12, 'Stop 12 question used the wrong stop');
    const answer = Number(question.answerId);
    assert(answer >= 1 && answer <= 8, `Stop 12 answer ${question.answerId} is outside 1-8`);
    assert(!countVisualShowsNumeral(question.visual), 'Stop 12 rendered a numeral visual');
  }
}
const teach = countTeachQuestion(12, 1, Math.random, { op: 'count', max: 8 });
assert(teach.stopIndex === 12, 'Stop 12 teach used the wrong stop');

let extra = { ...emptyCountProgress(), current_stop: 11, current_level: 3, correct_streak: 0 };
let extraOpened: number | null = null;
for (let i = 0; i < 3; i += 1) {
  const result = applyCountAdaptive(extra, true, 12);
  extra = result.progress;
  extraOpened = result.stop_opened;
}
assert(extra.current_stop === 12, `Finishing stop 11 should open published stop 12, got ${extra.current_stop}`);
assert(extraOpened === 12, `stop_opened should be 12, got ${extraOpened}`);
rememberCountStops(undefined);

console.log('count with pip ok');
