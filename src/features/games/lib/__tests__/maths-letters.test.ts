import { isPickQuestion, localGameContent } from '@/features/games/lib/game-content';
import { buildPlayRound, newSessionSeed, questionFingerprint } from '@/features/games/lib/session-round';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const MATHS = ['bigger-number', 'missing-number', 'fair-sharing', 'balance-it', 'pips-shop'] as const;
const LETTERS = ['spelling', 'rhyme-time', 'big-small-letters'] as const;
const SHOP = new Set(['apple', 'pear', 'carrot', 'milk', 'ball', 'hat', 'flower', 'book', 'cup', 'car']);
const SPELL = new Set([
  'cat', 'dog', 'sun', 'hat', 'cup', 'bus', 'bed', 'pig', 'fox', 'cow', 'bug', 'hen', 'pot', 'pan', 'fan', 'van', 'box', 'jam', 'rug', 'mug', 'bat', 'rat',
  'frog', 'duck', 'fish', 'milk', 'ball', 'book', 'star', 'tree',
]);

for (const slug of [...MATHS, ...LETTERS]) {
  const content = localGameContent(slug);
  if (!content) fail(`Missing ${slug}`);
  assert(content.roundSize === 8, `${slug} round size ${content.roundSize}`);
  const prints = new Set<string>();
  for (const stop of content.stops) {
    assert(stop.questions.length >= 8, `${slug} L${stop.level} pool ${stop.questions.length}`);
    for (const question of stop.questions) {
      prints.add(questionFingerprint(question));
      if (!isPickQuestion(question)) fail(`${slug} question is not pick-one`);
      assert(!/\b(underscore|_)\b/i.test(question.speak ?? ''), `${slug} speak still says underscore`);
      assert(!(question.speak ?? '').includes('_'), `${slug} speak still has underscore`);
      if (slug === 'bigger-number' && question.scene?.kind === 'stones') {
        const { left, right, apples } = question.scene;
        if (stop.level === 1) {
          assert(left >= 1 && left <= 5 && right >= 1 && right <= 5, 'L1 bigger out of 1-5');
          assert(question.prompt.includes('bigger'), 'L1 asks bigger');
          assert(apples === true, 'L1 needs apple cues');
        } else if (stop.level === 2) {
          assert(left >= 1 && left <= 10 && right >= 1 && right <= 10, 'L2 bigger out of 1-10');
          assert(!apples, 'L2 should be numerals');
        } else {
          assert(left >= 10 && left <= 20 && right >= 10 && right <= 20, 'L3 bigger out of 10-20');
          assert(!apples, 'L3 should be numerals');
        }
      }
      if (slug === 'missing-number' && question.scene?.kind === 'missing') {
        const nums = question.scene.line.filter((n): n is number => n != null);
        const gaps = question.scene.line.filter((n) => n == null).length;
        assert(gaps === 1, 'missing needs one gap');
        if (stop.level === 1) {
          assert(question.scene.line[question.scene.line.length - 1] == null, 'L1 missing end');
          assert(nums.every((n) => n >= 1 && n <= 6) && Number(question.answerId) <= 6, 'L1 missing outside 1-6');
        } else if (stop.level === 2) {
          assert(question.scene.line[0] != null && question.scene.line[question.scene.line.length - 1] != null, 'L2 missing middle');
          assert([...nums, Number(question.answerId)].every((n) => n >= 1 && n <= 12), 'L2 missing outside 1-12');
        } else {
          const full = question.scene.line.map((n, i) => (n == null ? Number(question.answerId) : n));
          const step = full[1]! - full[0]!;
          const sequential = full.every((n, i) => i === 0 || n - full[i - 1]! === step);
          assert(sequential && (step === 1 || step === 2), 'L3 missing step');
          if (step === 1) assert(full.every((n) => n >= 10 && n <= 20), 'L3 missing 10-20');
          if (step === 2) assert(full.every((n) => n >= 2 && n <= 20), 'L3 counting by 2s');
        }
      }
      if (slug === 'fair-sharing' && question.scene?.kind === 'share') {
        const { total, friends } = question.scene;
        if (stop.level === 1) assert(friends === 2 && [4, 6, 8, 10].includes(total), `L1 share ${total}/${friends}`);
        if (stop.level === 2) assert(friends === 3 && [6, 9, 12, 15].includes(total), `L2 share ${total}/${friends}`);
        if (stop.level === 3) assert(friends === 4 && [8, 12, 16, 20].includes(total), `L3 share ${total}/${friends}`);
      }
      if (slug === 'balance-it' && question.scene?.kind === 'balance') {
        const total = Math.max(question.scene.left, question.scene.right);
        if (stop.level === 1) assert(total <= 5, `L1 balance total ${total}`);
        if (stop.level === 2) assert(total <= 9, `L2 balance total ${total}`);
        if (stop.level === 3) assert(total <= 14, `L3 balance total ${total}`);
      }
      if (slug === 'pips-shop' && question.scene?.kind === 'shop') {
        const items = question.scene.items?.map((row) => row.item) ?? [question.scene.item ?? ''];
        assert(items.every((item) => SHOP.has(item)), `shop item ${items.join(',')}`);
        if (stop.level === 1) assert(Number(question.answerId) >= 1 && Number(question.answerId) <= 5, 'L1 shop price');
        if (stop.level === 2) assert(Number(question.answerId) <= 10, 'L2 shop total');
        if (stop.level === 3) {
          assert((question.scene.have ?? 0) <= 12, 'L3 have within 12');
          assert(question.prompt.includes('How many stars are left?'), 'L3 change prompt');
        }
      }
      if (slug === 'spelling') {
        assert(question.word && SPELL.has(question.word), `spelling word ${question.word}`);
        assert(question.speak === `${question.word!.charAt(0).toUpperCase()}${question.word!.slice(1)}! What letter is missing in ${question.word}?`, `spelling speak ${question.speak}`);
        assert(question.prompt.includes(`What letter is missing in ${question.word}?`), `spelling prompt ${question.prompt}`);
        if (stop.level === 1) {
          assert(question.word!.length === 3, 'L1 spelling CVC');
          assert(question.missingIndex === 0, 'L1 missing first');
        }
        if (stop.level === 2) assert(question.missingIndex === question.word!.length - 1, 'L2 missing last');
      }
      if (slug === 'big-small-letters') {
        assert(question.heroLetter && question.heroLetter === question.answerId.toUpperCase(), 'hero letter');
        assert(question.prompt.startsWith('Find the little '), `big-small prompt ${question.prompt}`);
        assert(question.success === `Big ${question.heroLetter}, little ${question.answerId}!`, `success ${question.success}`);
      }
    }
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

const letters = localGameContent('big-small-letters');
if (!letters) fail('Missing big-small-letters');
const seen = new Set<string>();
for (const stop of letters.stops) {
  for (const question of stop.questions) {
    if (isPickQuestion(question) && question.heroLetter) seen.add(question.heroLetter);
  }
}
assert(seen.size === 26, `big-small covers ${seen.size} letters`);

console.log('maths-letters ok');
