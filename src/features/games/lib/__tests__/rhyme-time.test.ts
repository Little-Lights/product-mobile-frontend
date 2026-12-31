import { isPickQuestion, localGameContent } from '@/features/games/lib/game-content';
import { RHYME_FAMILIES, rhymeFamilyOf } from '@/features/games/lib/rhyme-families';
import { hasRealPicture } from '@/features/games/lib/word-art';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

const content = localGameContent('rhyme-time');
if (!content) fail('Missing rhyme-time content');
assert(content.roundSize === 8, `round length should be 8, got ${content.roundSize}`);
assert(Object.keys(RHYME_FAMILIES).length >= 8, `need at least 8 rhyme families, got ${Object.keys(RHYME_FAMILIES).length}`);
for (const [family, words] of Object.entries(RHYME_FAMILIES)) {
  assert(words.length >= 3, `family ${family} needs 3+ words`);
  for (const word of words) {
    assert(hasRealPicture(word), `family word ${word} has no real picture`);
    assert(word !== 'tomato' && word !== 'potato', 'tomato/potato should be dropped');
  }
}

let checked = 0;
for (const stop of content.stops) {
  assert(stop.questions.length >= 8, `rhyme L${stop.level} needs at least 8 questions`);
  for (const question of stop.questions) {
    if (!isPickQuestion(question)) fail('rhyme question is not pick-one');
    const cue = question.cue;
    if (!cue) fail(`rhyme ${question.key} missing cue`);
    assert(hasRealPicture(cue), `cue ${cue} has no real picture`);
    const cueFamily = rhymeFamilyOf(cue);
    const answerFamily = rhymeFamilyOf(question.answerId);
    assert(cueFamily, `cue ${cue} is not in a curated family`);
    assert(answerFamily === cueFamily, `${cue} / ${question.answerId} are not the same rhyme family`);
    assert(question.answerId !== cue, `answer equals cue ${cue}`);
    assert(!question.choices.some((choice) => choice.id === cue), `cue ${cue} used as a distractor`);
    for (const choice of question.choices) {
      assert(hasRealPicture(choice.id), `choice ${choice.id} has no real picture of that word`);
      if (choice.id === question.answerId) continue;
      assert(choice.id !== cue, `distractor equals cue ${cue}`);
      assert(rhymeFamilyOf(choice.id) !== cueFamily, `distractor ${choice.id} is in the ${cue} family`);
    }
    assert(question.prompt === `Which word rhymes with ${cue}?`, `unexpected prompt: ${question.prompt}`);
    assert(!new RegExp(`\\b${question.answerId}\\b`, 'i').test(question.hint), `hint said the answer for ${cue}`);
    if (stop.level === 1) assert(question.choices.length === 2, 'L1 needs 2 choices');
    if (stop.level === 2) assert(question.choices.length === 3, 'L2 needs 3 choices');
    if (stop.level === 3) assert(question.choices.length === 4, 'L3 needs 4 choices');
    checked += 1;
  }
}

console.log(`rhyme-time ok: ${checked} questions`);
