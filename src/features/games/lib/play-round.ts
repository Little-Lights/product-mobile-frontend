import { isOrderQuestion, isPickQuestion, type GameContent, type PickQuestion } from './game-content';
import { buildPlayRound, mulberry32, shuffleWithRng } from './session-round';

// Packs can offer several distractors. Present only one, keeping the authored answer.
export function twoChoices<T extends PickQuestion>(q: T, random: () => number): T {
  if (q.choices.length <= 2) return q;
  const answer = q.choices.find(choice => choice.id === q.answerId)!;
  const alternatives = q.choices.filter(choice => choice.id !== q.answerId);
  // Preserve authored near-misses even with two cards on the board.
  const close = q.key.startsWith('rhyme-l3') || q.key.startsWith('first-words-l3')
    ? alternatives.filter(choice => choice.id[0] === (q.cue ?? q.answerId)[0]) : [];
  const pool = close.length ? close : alternatives;
  const other = pool[Math.floor(random() * pool.length)];
  return { ...q, choices: shuffleWithRng([answer, other], random) };
}

export function childRound(content: GameContent, level: number, seed: number, previous: string[]) {
  const random = mulberry32(seed);
  const size = content.slug === 'trace-numbers' ? 4 : Math.min(5, content.roundSize ?? 5);
  const round = buildPlayRound({ ...content, roundSize: size }, level, seed, previous);
  return round.map(({ q, stop }) => {
    if (isPickQuestion(q)) {
      const question = twoChoices(q, random);
      // Keep the two action buttons stable in Float or Sink.
      if (question.floatItem && ['float', 'sink'].includes(question.answerId)) {
        return { stop, q: { ...question, choices: [...question.choices].sort((a, b) => a.id.localeCompare(b.id)) } };
      }
      return { stop, q: question };
    }
    if (isOrderQuestion(q) && q.word) {
      return { stop, q: { ...q, choices: shuffleWithRng(q.choices, random) } };
    }
    return { q, stop };
  });
}
