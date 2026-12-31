import { generateCountQuestion } from '../src/features/games/lib/count-with-pip-generator';

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

for (const stop of [1, 2, 3]) {
  for (let i = 0; i < 20; i += 1) {
    const q = generateCountQuestion(stop, 3);
    assert(q.visual.kind !== 'group' || q.visual.show !== 'numbers', `Stop ${stop} L3 printed a numeral visual`);
    assert(q.visual.kind !== 'quick' || q.visual.show !== 'numbers', `Stop ${stop} L3 quick look printed a numeral`);
    assert(q.visual.kind !== 'ten_frame' || q.visual.show !== 'numbers', `Stop ${stop} L3 ten-frame printed a numeral`);
  }
}

for (let i = 0; i < 20; i += 1) {
  const q = generateCountQuestion(4, 2);
  assert(q.visual.kind === 'number_line', 'Stop 4 L2 should use a number line gap');
  if (q.visual.kind === 'number_line') {
    assert(q.visual.line.includes(null), 'Stop 4 number line must hide the answer');
    assert(!q.visual.line.includes(Number(q.answerId)), 'Stop 4 number line printed the answer');
  }
}

for (let i = 0; i < 12; i += 1) {
  const take = generateCountQuestion(8, 2);
  assert(take.visual.kind === 'subtract', 'Stop 8 should fade taken-away apples');
  const missing = generateCountQuestion(9, 2);
  assert(missing.visual.kind === 'missing', 'Stop 9 should show known apples only');
  if (missing.visual.kind === 'missing') {
    assert(missing.visual.a < missing.visual.total, 'Stop 9 missing count');
  }
  const twenty = generateCountQuestion(10, 2);
  assert(twenty.visual.kind === 'add_sub_20', 'Stop 10 should use the double ten-frame visual');
  const share1 = generateCountQuestion(11, 1);
  const share2 = generateCountQuestion(11, 2);
  const share3 = generateCountQuestion(11, 3);
  assert(share1.visual.kind === 'share' && share1.visual.friends === 2, 'Stop 11 L1 shares with 2 friends');
  assert(share2.visual.kind === 'share' && share2.visual.friends === 3, 'Stop 11 L2 shares with 3 friends');
  assert(share3.visual.kind === 'share' && share3.visual.friends === 4, 'Stop 11 L3 shares with 4 friends');
}

const tap1 = generateCountQuestion(1, 1);
assert(tap1.visual.kind === 'group' && tap1.visual.tapCount === true, 'Stop 1 should be tap-to-count');
const tap3 = generateCountQuestion(3, 1);
assert(tap3.visual.kind === 'ten_frame' && tap3.visual.tapCount === true, 'Stop 3 should be tap-to-count');

console.log('count rebuild checks ok');
