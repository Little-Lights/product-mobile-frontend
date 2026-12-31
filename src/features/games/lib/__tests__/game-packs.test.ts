import { localGameContent, isPickQuestion } from '@/features/games/lib/game-content';
import { rememberGamePacks } from '@/features/games/lib/game-packs';
import { liveRhymeFamilies } from '@/features/games/lib/rhyme-families';

function fail(message: string): never {
  throw new Error(message);
}

function assert(cond: unknown, message: string) {
  if (!cond) fail(message);
}

rememberGamePacks([
  {
    id: 1,
    kind: 'words',
    slug: 'more-spelling',
    title: 'More spelling',
    parent_description: 'Extra words',
    scope: 'catalog',
    payload: { words: ['cake', 'sun'] },
  },
]);

const spelling = localGameContent('spelling');
if (!spelling) fail('Missing spelling content');
const spellingWords = spelling.stops.flatMap((stop) => stop.questions).filter(isPickQuestion).map((question) => question.word ?? '');
assert(spellingWords.includes('cake'), 'Published spelling pack word cake should appear in play');

rememberGamePacks([
  {
    id: 2,
    kind: 'rhyme_family',
    slug: 'rhyme-ill',
    title: 'Rhyme ill',
    payload: { family: 'en', words: ['hen', 'pen', 'ten'] },
  },
]);
assert(liveRhymeFamilies().en?.includes('hen'), 'Seed rhyme family should stay available');

rememberGamePacks([]);
const plain = localGameContent('spelling');
if (!plain) fail('Missing spelling content after clearing packs');
const plainWords = plain.stops.flatMap((stop) => stop.questions).filter(isPickQuestion).map((question) => question.word ?? '');
assert(!plainWords.includes('cake'), 'Clearing packs should remove published spelling words');

console.log('game packs ok');
