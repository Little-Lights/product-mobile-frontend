import type { GamesCatalog, GamesCatalogGame } from '@/api/schemas';
import { isVisibleGame, isVisibleTopicSlug } from '@/features/games/lib/visible-catalog';

export function findCatalogGame(
  catalog: GamesCatalog | undefined,
  slug: string,
): { game: GamesCatalogGame; topicName: string; topicSlug: string } | null {
  if (!catalog || !slug) return null;
  for (const topic of catalog.topics) {
    if (!isVisibleTopicSlug(topic.slug) || topic.slug === 'authored-games') continue;
    const game = topic.games.find((row) => row.slug === slug);
    if (game && isVisibleGame(game)) return { game, topicName: topic.name, topicSlug: topic.slug };
  }
  return null;
}

export function isLiveGame(game: GamesCatalogGame | null | undefined): boolean {
  return game?.status === 'live';
}
