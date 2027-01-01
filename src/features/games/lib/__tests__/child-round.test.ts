import { applyCountAdaptive, emptyCountProgress } from '../count-adaptive';
import { KEPT_GAME_SLUGS } from '../visible-catalog';
import { isMazeQuestion, isOrderQuestion, isPairsQuestion, isPickQuestion, isTraceQuestion, localGameContent } from '../game-content';
import { generateCountQuestion } from '../count-with-pip-generator';
import { COUNT_STOPS } from '../count-with-pip-stops';
import { childRound, twoChoices } from '../play-round';
import { mulberry32, roundSignature } from '../session-round';

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

for (const slug of KEPT_GAME_SLUGS) {
  if (slug === 'count-with-pip') continue;
  const content = localGameContent(slug);
  check(content, slug);
  const expected = slug === 'memory-garden' ? 1 : slug === 'draw-with-pip' ? 3 : slug === 'trace-numbers' ? 4 : 5;
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 24; seed++) {
      const round = childRound(content, level, seed, []);
      check(round.length === expected, `${slug} round length`);
      check(roundSignature(round) === roundSignature(childRound(content, level, seed, [])), `${slug} unstable deal`);
      for (const { q, stop } of round) {
        check(stop.level === level, `${slug} changed difficulty`);
        if (isPickQuestion(q)) {
          check(q.choices.length === (slug === 'trace-numbers' ? 1 : 2), q.key);
          check(q.choices.filter(choice => choice.id === q.answerId).length === 1, q.key);
          check(q.choices.every(choice => choice.label.trim()), q.key);
          if (q.look === 'pictures' && !q.floatItem) {
            check(q.choices.every(choice => choice.art || choice.count || choice.color || slug === 'letters-a-z'), q.key);
            if (q.choices.every(choice => choice.art)) check(q.choices[0].art !== q.choices[1].art, q.key);
          }
          if (q.heroLetter === 'X' && slug === 'letter-sounds') check(q.prompt.includes('ends'), q.key);
          if (slug === 'numbers') check(q.choices.every(choice => choice.count), q.key);
        } else if (isTraceQuestion(q)) {
          check(q.strokes?.length, q.key);
          for (const line of q.strokes) {
            check(line.length >= 2 && line.every(({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1), q.key);
          }
          if (slug === 'draw-with-pip') check(q.decorate && q.strokes.length === level, q.key);
        } else if (isOrderQuestion(q)) {
          check(q.order.every(id => q.choices.some(choice => choice.id === id)), q.key);
        } else if (isPairsQuestion(q)) {
          for (const card of q.cards) check(q.cards.filter(row => row.pairId === card.pairId).length === 2, q.key);
        } else {
          check(isMazeQuestion(q) && q.path.length > 1, q.key);
        }
      }
    }
  }
}

let progress = emptyCountProgress();
for (const stop of COUNT_STOPS) {
  for (const level of [1, 2, 3]) {
    for (const correct of [true, true, true, true, false, false]) {
      progress = applyCountAdaptive(progress, correct, COUNT_STOPS.length, false).progress;
      check(progress.current_level === level && progress.current_stop === stop.index, 'Early count advancement');
    }
    progress = applyCountAdaptive(progress, true, COUNT_STOPS.length, true).progress;
    const random = mulberry32(stop.index * 100 + level);
    for (let i = 0; i < 50; i++) {
      const q = twoChoices(generateCountQuestion(stop.index, level, stop.rules, random), random);
      check(q.choices.length === 2 && q.choices.some(choice => choice.id === q.answerId), q.key);
    }
  }
}
check(progress.completed_stops.length === COUNT_STOPS.length, 'Missing completed stop');
console.log(`Playable rounds checked for ${KEPT_GAME_SLUGS.length} games across all levels`);
