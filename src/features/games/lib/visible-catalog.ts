import type { GamesCatalog, GamesCatalogGame, GamesCatalogTopic } from '@/api/schemas';

/** Topics the child can see. Live servers may still return removed topics. */
export const VISIBLE_TOPIC_SLUGS = ['authored-games', 'maths', 'reading-letters', 'shapes-space', 'thinking-creative', 'picture-world'] as const;

/** Games the child can see and play. Old slugs from a live server stay hidden. */
export const KEPT_GAME_SLUGS = [
  'count-with-pip',
  'which-bowl-has-more',
  'number-hop',
  'pips-picnic',
  'trace-numbers',
  'bigger-number',
  'missing-number',
  'fair-sharing',
  'balance-it',
  'pips-shop',
  'spelling',
  'rhyme-time',
  'big-small-letters',
  'build-a-word',
  'trace',
  'letter-sounds',
  'first-words',
  'guess',
  'pips-maze',
  'shape-match',
  'smallest-to-biggest',
  'trace-shapes',
  'draw-with-pip',
  'memory-garden',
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
] as const;

const TOPIC_SET = new Set<string>(VISIBLE_TOPIC_SLUGS);
const GAME_SET = new Set<string>(KEPT_GAME_SLUGS);

export function isVisibleTopicSlug(slug: string | null | undefined): boolean {
  return !!slug && TOPIC_SET.has(slug);
}

export function isKeptGameSlug(slug: string | null | undefined): boolean {
  return !!slug && GAME_SET.has(slug);
}

export function isVisibleGame(game: GamesCatalogGame): boolean {
  return game.status !== 'hidden' && isKeptGameSlug(game.slug);
}

export function visibleGames(topic: GamesCatalogTopic): GamesCatalogGame[] {
  return topic.games.filter(isVisibleGame);
}

export function visibleTopics(catalog: GamesCatalog | undefined): GamesCatalogTopic[] {
  return (catalog?.topics ?? [])
    .filter((topic) => isVisibleTopicSlug(topic.slug))
    .map((topic) => ({ ...topic, games: visibleGames(topic) }))
    .filter((topic) => topic.games.length > 0);
}
