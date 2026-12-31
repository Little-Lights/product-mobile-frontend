import { spokenQuestionLine } from '@/features/games/lib/spoken-question';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

assert(spokenQuestionLine({ prompt: 'Tap the word cat.', speak: 'Tap the word cat.' }) === 'Tap the word cat.', 'first words full sentence');
assert(spokenQuestionLine({ prompt: 'Tap the word cat.', speak: 'cat' }) === 'Tap the word cat.', 'short speak cue stays inside the prompt');
assert(
  spokenQuestionLine({ prompt: 'Which picture starts with this sound?', speak: 'Which picture starts with this sound? ah' }) ===
    'Which picture starts with this sound? ah',
  'letter sound keeps the full spoken question',
);
assert(
  spokenQuestionLine({ prompt: 'Tap the letter that makes this sound.', speak: 'mmm' }) === 'Tap the letter that makes this sound. mmm',
  'phoneme is added after the full prompt',
);
assert(spokenQuestionLine({ prompt: 'Which word rhymes with cat?', speak: 'cat' }) === 'Which word rhymes with cat?', 'rhyme cue does not replace the question');
assert(
  spokenQuestionLine({ prompt: 'Cat! What letter is missing in cat?', speak: 'Cat!' }) === 'Cat! What letter is missing in cat?',
  'spelling word cue does not replace the question',
);

console.log('spoken question line ok');
