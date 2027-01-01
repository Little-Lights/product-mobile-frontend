import {
  gamesCatalogSchema,
  type GamesCatalog,
  type GamesCatalogGame,
} from '@/api/schemas';
import { DAILY_STAR_CAP } from '@/features/games/lib/local-stars';

/**
 * TEMPORARY: local seed catalog for the Games tab.
 *
 * The Games backend is not built yet, so GET /api/games/catalog answers 404.
 * Until it exists, the app falls back to this seed (same schema as the server
 * response). Remove this file and the fallback in getGamesCatalog once the
 * backend ships.
 *
 * tile_url uses "local:<name>" so the app shows the bundled design art in
 * assets/images/games. Real server URLs will replace these.
 */

type SeedGame = Omit<GamesCatalogGame, 'tile_url' | 'child_state' | 'progress_label'> & {
  art: string;
  child_state?: GamesCatalogGame['child_state'];
  progress_label?: string | null;
};

function game(
  topic: string,
  slug: string,
  name: string,
  short_description: string,
  art: string,
  extra: Partial<Pick<SeedGame, 'kind' | 'status' | 'uses_lessons' | 'is_path' | 'child_state' | 'progress_label'>> = {},
): SeedGame & { topic: string } {
  return {
    topic,
    slug,
    name,
    short_description,
    art,
    kind: extra.kind ?? 'pick_one',
    status: extra.status ?? 'coming_soon',
    uses_lessons: extra.uses_lessons ?? false,
    is_path: extra.is_path ?? false,
    child_state: extra.child_state,
    progress_label: extra.progress_label,
  };
}

const TOPICS: { slug: string; name: string; icon: string | null }[] = [
  { slug: 'maths', name: 'Maths', icon: null },
  { slug: 'reading-letters', name: 'Reading & Letters', icon: null },
  { slug: 'shapes-space', name: 'Shapes & Space', icon: null },
  { slug: 'thinking-creative', name: 'Thinking & Creative', icon: null },
  { slug: 'picture-world', name: 'Picture World', icon: null },
];

const GAMES = [
  game('maths', 'count-with-pip', 'Count with Pip', "11 stops, at Rick's own pace", 'math-count', {
    status: 'live',
    is_path: true,
  }),
  game('maths', 'which-bowl-has-more', 'Which Bowl Has More?', 'Compare two bowls', 'math-bowls'),
  game('maths', 'number-hop', 'Number Hop', 'Hop between numbers', 'math-hop'),
  game('maths', 'pips-picnic', "Pip's Picnic", 'Count treats for friends', 'math-picnic'),
  game('maths', 'trace-numbers', 'Trace Numbers', 'Trace numbers 1 to 10 and count objects', 'item-numbers', {
    status: 'live',
  }),
  game('maths', 'bigger-number', 'Bigger Number', 'Pick the larger stone', 'math-stones'),
  game('maths', 'missing-number', 'Missing Number', 'Fill the gap in the line', 'math-missing'),
  game('maths', 'fair-sharing', 'Fair Sharing', 'Split snacks equally', 'math-sharing'),
  game('maths', 'balance-it', 'Balance It', 'Make both sides even', 'math-balance'),
  game('maths', 'pips-shop', "Pip's Shop", 'Pay with star tokens', 'math-shop'),

  game('reading-letters', 'spelling', 'Spelling', 'Spell lesson words', 'rl-spelling', { uses_lessons: true }),
  game('reading-letters', 'rhyme-time', 'Rhyme Time', 'Find words that rhyme', 'rl-rhyme-time'),
  game('reading-letters', 'big-small-letters', 'Big & Small Letters', 'Pair A with a', 'rl-big-small'),
  game('reading-letters', 'build-a-word', 'Build a Word', 'Arrange letter blocks', 'rl-build-word'),
  game('reading-letters', 'trace', 'Trace', 'Trace letters with Pip', 'rl-trace', { status: 'live', uses_lessons: true }),
  game('reading-letters', 'letter-sounds', 'Letter Sounds', 'Match letters to sounds', 'rl-letter-sounds', {
    status: 'live',
  }),
  game('reading-letters', 'first-words', 'First Words', 'Read picture words', 'rl-first-words'),
  game('reading-letters', 'guess', 'Guess', 'Choose the picture', 'rl-guess', { uses_lessons: true }),

  game('shapes-space', 'pips-maze', "Pip's Maze", 'Find the way to Panda', 'shapes-maze'),
  game('shapes-space', 'shape-match', 'Shape Match', 'Find matching shapes', 'shapes-match', { status: 'live' }),
  game('shapes-space', 'smallest-to-biggest', 'Smallest to Biggest', 'Line things up by size', 'shapes-size'),
  game('shapes-space', 'trace-shapes', 'Trace Shapes', 'Trace lines, patterns, and 6 shapes', 'shapes-match', {
    status: 'live',
  }),

  game('thinking-creative', 'draw-with-pip', 'Draw with Pip', 'Trace a picture and add your own details', 'item-colours'),
  game('thinking-creative', 'memory-garden', 'Memory Garden', 'Match hidden leaf pairs', 'thinking-memory', {
    status: 'live',
    kind: 'pairs',
  }),
  game('thinking-creative', 'float-or-sink', 'Float or Sink', 'Test things at the pond', 'thinking-float'),
  game('thinking-creative', 'what-comes-next', 'What Comes Next', 'Finish the fruit pattern', 'thinking-next'),

  game('picture-world', 'fruits', 'Fruits', 'Learn and find fruits', 'item-apple', { kind: 'look_learn' }),
  game('picture-world', 'vegetables', 'Vegetables', 'Learn and find vegetables', 'item-carrot', { kind: 'look_learn' }),
  game('picture-world', 'animals', 'Animals', 'Learn and find animals', 'item-cow', { kind: 'look_learn' }),
  game('picture-world', 'vehicles', 'Vehicles', 'Learn and find vehicles', 'item-car', { kind: 'look_learn' }),
  game('picture-world', 'colours', 'Colours', 'Learn and find colours', 'item-colours', { kind: 'look_learn' }),
  game('picture-world', 'body-parts', 'Body parts', 'Learn and find body parts', 'item-hand', { kind: 'look_learn' }),
  game('picture-world', 'at-home', 'At home', 'Learn and find things at home', 'item-chair', { kind: 'look_learn' }),
  game('picture-world', 'letters-a-z', 'Letters A–Z', 'Learn and find letters', 'item-letters', { kind: 'look_learn' }),
  game('picture-world', 'numbers', 'Numbers', 'Learn and find numbers', 'item-numbers', { kind: 'look_learn' }),
];

function buildSeed(): GamesCatalog {
  const raw = {
    stars_today: { earned: 0, cap: DAILY_STAR_CAP, balance: 0 },
    topics: TOPICS.map((topic) => ({
      slug: topic.slug,
      name: topic.name,
      icon_url: topic.icon,
      games: GAMES.filter((row) => row.topic === topic.slug).map((row) => ({
        slug: row.slug,
        name: row.name,
        short_description: row.short_description,
        kind: row.kind,
        tile_url: `local:${row.art}`,
        status: row.status,
        uses_lessons: row.uses_lessons,
        is_path: row.is_path,
        child_state: row.child_state ?? (row.status === 'live' ? 'new' : 'sleeping'),
        progress_label: row.progress_label ?? null,
      })),
    })),
  };
  return gamesCatalogSchema.parse(raw);
}

/** Game slug to the bundled art name, used to show local pictures when the server tile is missing. */
export const SEED_GAME_ART: Record<string, string> = Object.fromEntries(GAMES.map((row) => [row.slug, row.art]));

/** TEMPORARY: see the note at the top of this file. */
export const SEED_GAMES_CATALOG: GamesCatalog = buildSeed();
