import { isPickQuestion, localGameContent } from '@/features/games/lib/game-content';
import { isPictureWorldSlug } from '@/features/games/lib/picture-world';
import { buildPlayRound, newSessionSeed, questionFingerprint, roundSignature } from '@/features/games/lib/session-round';

const PICK_ONE_SLUGS = [
  'which-bowl-has-more',
  'bigger-number',
  'missing-number',
  'number-hop',
  'pips-picnic',
  'fair-sharing',
  'balance-it',
  'pips-shop',
  'guess',
  'spelling',
  'first-words',
  'rhyme-time',
  'big-small-letters',
  'letter-sounds',
  'shape-match',
  'float-or-sink',
  'what-comes-next',
  'fruits',
  'vegetables',
  'animals',
  'vehicles',
  'colours',
  'body-parts',
  'at-home',
  'letters-a-z',
  'numbers',
];

function fail(message: string): never {
  throw new Error(message);
}

function slotRange(choiceCount: number): { min: number; max: number } {
  if (choiceCount <= 2) return { min: 0.35, max: 0.65 };
  if (choiceCount === 3) return { min: 0.2, max: 0.47 };
  return { min: 0.14, max: 0.36 };
}

function simulate(slug: string, level: number) {
  const content = localGameContent(slug);
  if (!content) fail(`Missing content for ${slug}`);
  const expectRound = isPictureWorldSlug(slug) ? 5 : content.roundSize;
  const signatures: string[] = [];
  const slotHits = new Map<number, number[]>();
  let lockstep = 0;
  let pickRounds = 0;

  for (let session = 0; session < 100; session += 1) {
    const seed = newSessionSeed();
    const round = buildPlayRound(content, level, seed, session === 0 ? [] : []);
    if (round.length !== expectRound) fail(`${slug} L${level}: round length ${round.length}, want ${expectRound}`);
    signatures.push(roundSignature(round));
    const prints = round.map((row) => questionFingerprint(row.q));
    if (new Set(prints).size !== prints.length) fail(`${slug} L${level}: round repeated the same question`);
    const picks = round.filter((row) => isPickQuestion(row.q));
    if (picks.length === 0) continue;
    pickRounds += 1;
    const pickQuestions = picks.flatMap((row) => (isPickQuestion(row.q) ? [row.q] : []));
    for (const question of pickQuestions) {
      const choiceCount = question.choices.length;
      if (choiceCount < 2) continue;
      const slot = question.choices.findIndex((choice) => choice.id === question.answerId);
      const counts = slotHits.get(choiceCount) ?? Array.from({ length: choiceCount }, () => 0);
      if (slot >= 0 && slot < counts.length) counts[slot] += 1;
      slotHits.set(choiceCount, counts);
    }
    const twoChoiceSlots = pickQuestions.filter((question) => question.choices.length === 2).map((question) =>
      question.choices.findIndex((choice) => choice.id === question.answerId),
    );
    if (twoChoiceSlots.length >= 4) {
      const lock = twoChoiceSlots.every((slot, index) => slot === index % 2);
      const lockAlt = twoChoiceSlots.every((slot, index) => slot === (index + 1) % 2);
      if (lock || lockAlt) lockstep += 1;
    }
  }

  const unique = new Set(signatures);
  if (unique.size < 2) fail(`${slug} L${level}: consecutive sessions produced identical question+choice sequences`);
  if (signatures[0] === signatures[1]) fail(`${slug} L${level}: first two sessions were identical`);

  if (pickRounds > 0 && lockstep > 40) {
    fail(`${slug} L${level}: 0,1,0,1 lockstep in ${lockstep}/100 rounds`);
  }

  for (const [choiceCount, counts] of slotHits) {
    const total = counts.reduce((sum, value) => sum + value, 0);
    if (total < 20) continue;
    const { min, max } = slotRange(choiceCount);
    counts.forEach((count, slot) => {
      const share = count / total;
      if (share < min || share > max) {
        fail(
          `${slug} L${level}: slot ${slot} of ${choiceCount} got ${(share * 100).toFixed(1)}% (want ${min * 100}-${max * 100}%)`,
        );
      }
    });
    if (choiceCount === 2) {
      const index0 = counts[0] / total;
      if (index0 > 0.7) fail(`${slug} L${level}: index-0 bias ${(index0 * 100).toFixed(1)}%`);
    }
  }
}

const UNIQUE_EXCEPTIONS: Record<string, number> = {
  'trace-numbers': 10,
  'trace-shapes': 11,
};

const ALL_GAME_SLUGS = [
  ...PICK_ONE_SLUGS,
  'smallest-to-biggest',
  'build-a-word',
  'memory-garden',
  'pips-maze',
  'trace',
  'trace-shapes',
  'trace-numbers',
  'count-with-pip',
];

function assertNoDuplicateQuestions(slug: string, level: number) {
  const content = localGameContent(slug);
  if (!content) fail(`Missing content for ${slug}`);
  for (let session = 0; session < 100; session += 1) {
    const round = buildPlayRound(content, level, newSessionSeed(), []);
    if (slug === 'trace-numbers') {
      const ids = round.map((row) => (isPickQuestion(row.q) ? row.q.answerId : row.q.key));
      for (let i = 1; i < ids.length; i += 1) {
        if (ids[i] === ids[i - 1]) fail(`${slug} L${level}: immediate repeat of ${ids[i]}`);
      }
      continue;
    }
    const prints = round.map((row) => questionFingerprint(row.q));
    if (new Set(prints).size !== prints.length) fail(`${slug} L${level}: round repeated the same question`);
  }
}

function uniqueQuestionCount(slug: string): number {
  const content = localGameContent(slug);
  if (!content) fail(`Missing content for ${slug}`);
  const prints = new Set<string>();
  for (const stop of content.stops) {
    for (const question of stop.questions) prints.add(questionFingerprint(question));
  }
  return prints.size;
}

let checked = 0;
for (const slug of PICK_ONE_SLUGS) {
  for (const level of [1, 2, 3]) {
    simulate(slug, level);
    checked += 1;
  }
}

for (const slug of ALL_GAME_SLUGS) {
  if (isPictureWorldSlug(slug) || slug === 'count-with-pip') continue;
  const content = localGameContent(slug);
  if (!content) fail(`Missing content for ${slug}`);
  const expectRound = slug === 'memory-garden' ? 1 : 8;
  if (content.roundSize !== expectRound) fail(`${slug}: roundSize ${content.roundSize}, want ${expectRound}`);
  for (const level of [1, 2, 3]) {
    const round = buildPlayRound(content, level, newSessionSeed(), []);
    if (round.length !== expectRound) fail(`${slug} L${level}: round length ${round.length}, want ${expectRound}`);
  }
  const need = UNIQUE_EXCEPTIONS[slug] ?? 12;
  const count = uniqueQuestionCount(slug);
  if (count < need) fail(`${slug}: only ${count} real unique questions (need ${need})`);
  for (const level of [1, 2, 3]) assertNoDuplicateQuestions(slug, level);
}

console.log(`randomness ok: ${checked} slug/level combos x 100 sessions`);
