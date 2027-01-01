import type { ImageSource } from 'expo-image';

import { SEED_GAME_ART } from '@/api/games-seed-catalog';
import { mediaUrl } from '@/utils/media';

/**
 * Bundled Games art from the approved v7 design.
 * TEMPORARY: used while the backend has no tile images. Seed tiles use
 * "local:<name>" URLs; once the server sends real tile URLs these are only a
 * fallback for a missing tile.
 */
const LOCAL_ART: Record<string, ImageSource> = {
  'math-count': require('../../../../assets/images/games/math-count.jpg'),
  'math-bowls': require('../../../../assets/images/games/math-bowls.jpg'),
  'math-stones': require('../../../../assets/images/games/math-stones.jpg'),
  'math-missing': require('../../../../assets/images/games/math-missing.jpg'),
  'math-hop': require('../../../../assets/images/games/math-hop.jpg'),
  'math-picnic': require('../../../../assets/images/games/math-picnic.jpg'),
  'math-sharing': require('../../../../assets/images/games/math-sharing.jpg'),
  'math-balance': require('../../../../assets/images/games/math-balance.jpg'),
  'math-shop': require('../../../../assets/images/games/math-shop.jpg'),
  'rl-guess': require('../../../../assets/images/games/rl-guess.jpg'),
  'rl-spelling': require('../../../../assets/images/games/rl-spelling.jpg'),
  'rl-trace': require('../../../../assets/images/games/rl-trace.jpg'),
  'rl-letter-sounds': require('../../../../assets/images/games/rl-letter-sounds.jpg'),
  'rl-first-words': require('../../../../assets/images/games/rl-first-words.jpg'),
  'rl-rhyme-time': require('../../../../assets/images/games/rl-rhyme-time.jpg'),
  'rl-big-small': require('../../../../assets/images/games/rl-big-small.jpg'),
  'rl-build-word': require('../../../../assets/images/games/rl-build-word.jpg'),
  'shapes-match': require('../../../../assets/images/games/shapes-match.jpg'),
  'shapes-size': require('../../../../assets/images/games/shapes-size.jpg'),
  'shapes-maze': require('../../../../assets/images/games/shapes-maze.jpg'),
  'thinking-memory': require('../../../../assets/images/games/thinking-memory.jpg'),
  'thinking-float': require('../../../../assets/images/games/thinking-float.jpg'),
  'thinking-next': require('../../../../assets/images/games/thinking-next.jpg'),
  'item-apple': require('../../../../assets/optimized/games/item-apple.webp'),
  'item-carrot': require('../../../../assets/optimized/games/item-carrot.webp'),
  'item-cow': require('../../../../assets/optimized/games/item-cow.webp'),
  'item-car': require('../../../../assets/optimized/games/item-car.webp'),
  'item-colours': require('../../../../assets/optimized/games/item-colours.webp'),
  'item-hand': require('../../../../assets/optimized/games/item-hand.webp'),
  'item-chair': require('../../../../assets/optimized/games/item-chair.webp'),
  'item-letters': require('../../../../assets/optimized/games/item-letters.webp'),
  'item-numbers': require('../../../../assets/optimized/games/item-numbers.webp'),
};

export const gamesStarArt = require('../../../../assets/optimized/games/star.webp') as ImageSource;
export const gamesLeafArt = require('../../../../assets/optimized/games/sprout.webp') as ImageSource;
export const gamesFoxArt = require('../../../../assets/optimized/games/pip-fox-hand.webp') as ImageSource;

/**
 * Server slugs that differ from the seed slugs, mapped by hand to the seed slug.
 * Add a line here if the live catalog uses a different slug for a game.
 */
const SLUG_ALIASES: Record<string, string> = {};

/** Bundled picture for a game slug, or null when the app has none. */
export function localGameArt(slug: string | null | undefined): ImageSource | null {
  if (!slug) return null;
  const seedSlug = SLUG_ALIASES[slug] ?? slug;
  const art = SEED_GAME_ART[seedSlug];
  return art ? (LOCAL_ART[art] ?? null) : null;
}

/**
 * Picture for a game card.
 *
 * The bundled design art for the game slug comes first: the live server sends
 * tile_url values like "/static/games/<slug>.png", but those files do not exist
 * yet. A remote URL is used only when there is no local art, and null means
 * "show the soft placeholder".
 */
export function gameTileSource(
  slug: string | null | undefined,
  tileUrl: string | null | undefined,
): ImageSource | { uri: string } | null {
  const local = localGameArt(slug);
  if (local) return local;
  if (!tileUrl) return null;
  if (tileUrl.startsWith('local:')) return LOCAL_ART[tileUrl.slice('local:'.length)] ?? null;
  // A server placeholder path is not a real picture.
  if (/^\/?static\/games\//.test(tileUrl)) return null;
  const uri = mediaUrl(tileUrl);
  return uri ? { uri } : null;
}
