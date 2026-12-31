import { isPickQuestion, localGameContent } from '@/features/games/lib/game-content';
import { buildPlayRound, newSessionSeed, questionFingerprint } from '@/features/games/lib/session-round';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const content = localGameContent('which-bowl-has-more');
if (!content) fail('Missing which-bowl-has-more content');
assert(content.roundSize === 8, `round length should be 8, got ${content.roundSize}`);

const prints = new Set<string>();
for (const stop of content.stops) {
  for (const question of stop.questions) {
    prints.add(questionFingerprint(question));
    if (!isPickQuestion(question) || question.scene?.kind !== 'bowls') fail('which-bowl question missing bowls scene');
    assert(
      question.choices.every((choice) => choice.label !== 'Left bowl' && choice.label !== 'Right bowl'),
      'which-bowl still uses Left/Right bowl labels',
    );
    assert(question.hint === 'Count the apples in each bowl!', `unexpected hint: ${question.hint}`);
    const left = question.scene.left;
    const right = question.scene.right;
    const diff = Math.abs(left - right);
    if (stop.level === 1) {
      assert(question.prompt === 'Which bowl has more apples?', 'L1 must ask MORE');
      assert(left >= 1 && left <= 6 && right >= 1 && right <= 6, `L1 counts out of 1-6: ${left} vs ${right}`);
      assert(diff >= 2 && diff <= 4, `L1 diff should be 2-4, got ${diff}`);
    } else if (stop.level === 2) {
      assert(question.prompt === 'Which bowl has more apples?' || question.prompt === 'Which bowl has fewer apples?', 'L2 must mix MORE/FEWER');
      assert(left >= 2 && left <= 10 && right >= 2 && right <= 10, `L2 counts out of 2-10: ${left} vs ${right}`);
      assert(diff === 2, `L2 diff should be 2, got ${diff}`);
    } else {
      assert(question.prompt === 'Which bowl has more apples?' || question.prompt === 'Which bowl has fewer apples?', 'L3 must mix MORE/FEWER');
      assert(left >= 4 && left <= 12 && right >= 4 && right <= 12, `L3 counts out of 4-12: ${left} vs ${right}`);
      assert(diff >= 1 && diff <= 2, `L3 diff should be 1-2, got ${diff}`);
    }
  }
}
assert(prints.size >= 12, `which-bowl has only ${prints.size} unique items`);

const l2Asks = new Set(
  content.stops.find((stop) => stop.level === 2)?.questions.map((question) => question.prompt) ?? [],
);
assert(l2Asks.has('Which bowl has more apples?') && l2Asks.has('Which bowl has fewer apples?'), 'L2 must mix MORE and FEWER');
const l3Asks = new Set(
  content.stops.find((stop) => stop.level === 3)?.questions.map((question) => question.prompt) ?? [],
);
assert(l3Asks.has('Which bowl has more apples?') && l3Asks.has('Which bowl has fewer apples?'), 'L3 must mix MORE and FEWER');

for (const level of [1, 2, 3]) {
  const slotHits = [0, 0];
  for (let session = 0; session < 100; session += 1) {
    const round = buildPlayRound(content, level, newSessionSeed(), []);
    assert(round.length === 8, `L${level} round length ${round.length}`);
    const fingerprints = round.map((row) => questionFingerprint(row.q));
    assert(new Set(fingerprints).size === fingerprints.length, `L${level} round repeated a question`);
    const promptAnswers = round.flatMap((row) => (isPickQuestion(row.q) ? [`${row.q.prompt}|${row.q.answerId}|${JSON.stringify(row.q.scene)}`] : []));
    assert(new Set(promptAnswers).size === promptAnswers.length, `L${level} duplicate prompt+answerId+scene`);
    let lastSide: string | null = null;
    let streak = 0;
    for (const row of round) {
      const question = row.q;
      if (!isPickQuestion(question)) continue;
      const slot = question.choices.findIndex((choice) => choice.id === question.answerId);
      if (slot === 0 || slot === 1) slotHits[slot] += 1;
      if (question.answerId === lastSide) streak += 1;
      else {
        lastSide = question.answerId;
        streak = 1;
      }
      assert(streak <= 2, `L${level} answer side streak ${streak}`);
    }
  }
  const total = slotHits[0] + slotHits[1];
  const share0 = slotHits[0] / total;
  assert(share0 >= 0.35 && share0 <= 0.65, `L${level} slot distribution ${(share0 * 100).toFixed(1)}%`);
}

console.log('which bowl ok');
