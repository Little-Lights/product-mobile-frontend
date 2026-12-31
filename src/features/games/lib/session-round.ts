import {
  isMazeQuestion,
  isOrderQuestion,
  isPairsQuestion,
  isPickQuestion,
  isShapeQuestion,
  isTalkQuestion,
  isTraceQuestion,
  type GameContent,
  type GameQuestion,
  type GameStopContent,
  type PickQuestion,
} from '@/features/games/lib/game-content';

export const ROUND_SIZE = 8;

export type RoundItem = { q: GameQuestion; stop: GameStopContent };

export function newSessionSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 || 1;
}

export function mulberry32(seed: number): () => number {
  let value = seed || 1;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function levelStops(content: GameContent, level: number): GameStopContent[] {
  const stops = content.stops ?? [];
  const levelStops = stops.filter((row) => row.level === level);
  if (levelStops.length > 0) return levelStops;
  const fallback = stops.filter((row) => row.level === 1);
  return fallback.length > 0 ? fallback : stops;
}

function poolForLevel(content: GameContent, level: number): RoundItem[] {
  return levelStops(content, level).flatMap((stop) => stop.questions.map((q) => ({ q, stop })));
}

function answerSlot(question: PickQuestion): number {
  return question.choices.findIndex((choice) => choice.id === question.answerId);
}

function visualKey(question: GameQuestion): string {
  if (isPickQuestion(question)) {
    const scene = question.scene ? JSON.stringify(question.scene) : '';
    const heroes = (question.heroes ?? []).length;
    return `${question.speak ?? ''}|${scene}|${heroes}|${question.look ?? ''}|${question.hero ? 'hero' : ''}`;
  }
  if (isTraceQuestion(question)) return `${question.letter}|${question.word ?? ''}`;
  if (isShapeQuestion(question)) return question.targets.map((row) => row.id).join(',');
  if (isOrderQuestion(question)) return question.order.join(',');
  if (isPairsQuestion(question)) return question.cards.map((card) => card.pairId).join(',');
  if (isMazeQuestion(question)) return `${question.cols}x${question.rows}`;
  return '';
}

/** Identity of a question by what the child sees and answers, not by key. */
export function questionFingerprint(question: GameQuestion): string {
  const visual = visualKey(question);
  if (isPickQuestion(question)) {
    const scene = question.scene ? JSON.stringify(question.scene) : '';
    const jigsaw = question.jigsaw ? String(question.jigsaw.missing) : '';
    return `pick|${question.prompt}|${question.answerId}|${visual}|${scene}|${jigsaw}`;
  }
  if (isShapeQuestion(question)) {
    const targets = question.targets.map((row) => `${row.id}:${row.shape}:${row.match ? 1 : 0}`).join(',');
    return `shape|${question.prompt}|${targets}`;
  }
  if (isOrderQuestion(question)) {
    const labels = question.choices.map((choice) => `${choice.id}:${choice.label}`).join(',');
    return `order|${question.prompt}|${question.order.join(',')}|${labels}`;
  }
  if (isTalkQuestion(question)) {
    return `talk|${question.prompt}|${question.cards.map((card) => card.id).join(',')}`;
  }
  if (isPairsQuestion(question)) {
    const pairs = [...new Set(question.cards.map((card) => card.pairId))].sort().join(',');
    return `pairs|${question.prompt}|${pairs}|${question.cards.length}`;
  }
  if (isTraceQuestion(question)) {
    return `trace|${question.prompt}|${question.letter}|${question.word ?? ''}|${visual}`;
  }
  if (isMazeQuestion(question)) {
    const path = question.path.map((cell) => `${cell.x},${cell.y}`).join(';');
    return `maze|${question.prompt}|${question.cols}x${question.rows}|${path}`;
  }
  return 'unknown';
}

function shufflePickChoices(question: PickQuestion, rng: () => number): PickQuestion {
  return { ...question, choices: shuffleWithRng(question.choices, rng) };
}

function bowlSide(row: RoundItem): string | null {
  if (!isPickQuestion(row.q) || row.q.scene?.kind !== 'bowls') return null;
  return row.q.answerId;
}

/** Keep the larger/answer bowl from landing on the same side three times in a row. */
function unstreakBowlSides(picked: RoundItem[]): RoundItem[] {
  if (picked.length === 0 || picked.some((row) => bowlSide(row) == null)) return picked;
  const left = picked.filter((row) => bowlSide(row) === 'left');
  const right = picked.filter((row) => bowlSide(row) === 'right');
  const arranged: RoundItem[] = [];
  let last: string | null = null;
  let streak = 0;
  while (arranged.length < picked.length) {
    const preferLeft = left.length > right.length;
    const canLeft: boolean = left.length > 0 && !(last === 'left' && streak >= 2);
    const canRight: boolean = right.length > 0 && !(last === 'right' && streak >= 2);
    let side: 'left' | 'right' | null = null;
    if (canLeft && canRight) side = preferLeft ? 'left' : 'right';
    else if (canLeft) side = 'left';
    else if (canRight) side = 'right';
    else side = left.length > 0 ? 'left' : right.length > 0 ? 'right' : null;
    if (!side) break;
    const next = side === 'left' ? left.shift() : right.shift();
    if (!next) break;
    arranged.push(next);
    if (side === last) streak += 1;
    else {
      last = side;
      streak = 1;
    }
  }
  return arranged.length === picked.length ? arranged : picked;
}

function applyAntiStreak(question: PickQuestion, rng: () => number, lastSlot: number, streak: number): PickQuestion {
  let next = shufflePickChoices(question, rng);
  if (question.choices.length < 2) return next;
  let tries = 0;
  while (streak >= 2 && answerSlot(next) === lastSlot && tries < 12) {
    next = shufflePickChoices(question, rng);
    tries += 1;
  }
  if (streak >= 2 && answerSlot(next) === lastSlot) {
    const slot = answerSlot(next);
    const swapWith = (slot + 1 + Math.floor(rng() * (next.choices.length - 1))) % next.choices.length;
    const choices = [...next.choices];
    [choices[slot], choices[swapWith]] = [choices[swapWith], choices[slot]];
    next = { ...next, choices };
  }
  return next;
}

/**
 * Build one play round: shuffle the level pool with the session seed, pick
 * distinct questions (avoiding the previous round when the pool allows), then
 * shuffle each pick question's choices once.
 */
export function buildPlayRound(
  content: GameContent,
  level: number,
  sessionSeed: number,
  previousKeys: string[] = [],
): RoundItem[] {
  const pool = poolForLevel(content, level);
  if (pool.length === 0) return [];
  const roundSize = Math.max(1, content.roundSize || ROUND_SIZE);
  const rng = mulberry32(sessionSeed);
  if (content.slug === 'trace-numbers') {
    const round: RoundItem[] = [];
    let lastId: string | null = previousKeys.find((key) => key.startsWith('trace-last:'))?.slice('trace-last:'.length) ?? null;
    let bag = shuffleWithRng(pool, rng);
    while (round.length < roundSize) {
      if (bag.length === 0) bag = shuffleWithRng(pool, rng);
      const index = bag.findIndex((row) => isPickQuestion(row.q) && row.q.answerId !== lastId);
      const pickAt = index >= 0 ? index : 0;
      const [row] = bag.splice(pickAt, 1);
      if (!row) break;
      round.push(row);
      lastId = isPickQuestion(row.q) ? row.q.answerId : row.q.key;
    }
    return round;
  }
  const shuffled = shuffleWithRng(pool, rng);
  const previous = new Set(previousKeys);
  const seenBefore = (row: RoundItem) => previous.has(row.q.key) || previous.has(questionFingerprint(row.q));
  const fresh = shuffled.filter((row) => !seenBefore(row));
  const rest = shuffled.filter((row) => seenBefore(row));
  const ordered = [...fresh, ...rest];
  const picked: RoundItem[] = [];
  const usedKeys = new Set<string>();
  const usedPrints = new Set<string>();
  const bowlRound = ordered.some((row) => bowlSide(row) != null);
  if (bowlRound) {
    const leftPool = ordered.filter((row) => bowlSide(row) === 'left');
    const rightPool = ordered.filter((row) => bowlSide(row) === 'right');
    const half = Math.floor(roundSize / 2);
    const take = (pool: RoundItem[], want: number) => {
      for (const row of pool) {
        if (picked.filter((item) => bowlSide(item) === bowlSide(row)).length >= want) break;
        const print = questionFingerprint(row.q);
        if (usedKeys.has(row.q.key) || usedPrints.has(print)) continue;
        usedKeys.add(row.q.key);
        usedPrints.add(print);
        picked.push(row);
      }
    };
    take(leftPool, half);
    take(rightPool, roundSize - half);
    for (const row of ordered) {
      if (picked.length >= roundSize) break;
      const print = questionFingerprint(row.q);
      if (usedKeys.has(row.q.key) || usedPrints.has(print)) continue;
      usedKeys.add(row.q.key);
      usedPrints.add(print);
      picked.push(row);
    }
  } else {
    for (const row of ordered) {
      if (picked.length >= roundSize) break;
      const print = questionFingerprint(row.q);
      if (usedKeys.has(row.q.key) || usedPrints.has(print)) continue;
      usedKeys.add(row.q.key);
      usedPrints.add(print);
      picked.push(row);
    }
  }

  const sided = unstreakBowlSides(picked);
  let lastSlot = -1;
  let streak = 0;
  return sided.map((row, questionIndex) => {
    const questionRng = mulberry32((sessionSeed + (questionIndex + 1) * 9973) >>> 0);
    if (!isPickQuestion(row.q)) return row;
    const shuffledQuestion = applyAntiStreak(row.q, questionRng, lastSlot, streak);
    const slot = answerSlot(shuffledQuestion);
    if (slot === lastSlot) streak += 1;
    else {
      lastSlot = slot;
      streak = 1;
    }
    return { ...row, q: shuffledQuestion };
  });
}

export function roundSignature(round: RoundItem[]): string {
  return round
    .map((row) => {
      if (!isPickQuestion(row.q)) return row.q.key;
      return `${row.q.key}:${row.q.choices.map((choice) => choice.id).join(',')}:${row.q.answerId}`;
    })
    .join('|');
}
