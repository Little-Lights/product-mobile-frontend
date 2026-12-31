import { countTeachQuestion, generateCountQuestion } from '@/features/games/lib/count-with-pip-generator';
import { localGameContent } from '@/features/games/lib/game-content';
import { spokenQuestionLine } from '@/features/games/lib/spoken-question';
import { KEPT_GAME_SLUGS } from '@/features/games/lib/visible-catalog';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const FRAGMENT = /^(tap|find|trace|spell|starts with)\s+\S+$/i;

function words(line: string): string[] {
  return line.replace(/[!?.,]/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function check(slug: string, prompt: string, speak?: string) {
  const spoken = spokenQuestionLine({ prompt, speak });
  assert(prompt.trim().length > 0, `${slug}: empty prompt`);
  assert(!FRAGMENT.test(prompt.trim()), `${slug}: fragment prompt "${prompt}"`);
  assert(words(prompt).length >= 3, `${slug}: short prompt "${prompt}"`);
  assert(words(spoken).length >= 3, `${slug}: short spoken "${spoken}"`);
  if (speak && words(speak).length <= 2) {
    assert(spoken !== speak.trim(), `${slug}: spoken line is only the cue "${speak}"`);
  }
}

for (const slug of KEPT_GAME_SLUGS) {
  if (slug === 'count-with-pip') continue;
  const content = localGameContent(slug);
  if (!content) fail(`${slug}: missing content`);
  for (const stop of content.stops) {
    for (const question of stop.questions) {
      const speak = 'speak' in question ? question.speak : undefined;
      check(`${slug} L${stop.level}`, question.prompt, speak);
    }
  }
}

for (const stop of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
  for (const level of [1, 2, 3]) {
    const teach = countTeachQuestion(stop, level);
    check(`count-with-pip teach ${stop} L${level}`, teach.prompt, teach.speak);
    for (let i = 0; i < 8; i += 1) {
      const question = generateCountQuestion(stop, level);
      check(`count-with-pip ${stop} L${level}`, question.prompt, question.speak);
    }
  }
}

console.log('prompt completeness ok');
