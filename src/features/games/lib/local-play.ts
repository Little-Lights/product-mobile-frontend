import { isPictureWorldSlug } from '@/features/games/lib/picture-world';
import { isKeptGameSlug } from '@/features/games/lib/visible-catalog';

/** Maths wave games that can play on this phone while the server still says coming soon. */
export const MATHS_WAVE_SLUGS = [
  'which-bowl-has-more',
  'bigger-number',
  'missing-number',
  'number-hop',
  'pips-picnic',
  'fair-sharing',
  'balance-it',
  'pips-shop',
] as const;

/** Remaining topic-wave games, playable locally while the server still says coming soon. */
export const REST_WAVE_SLUGS = [
  'first-words',
  'rhyme-time',
  'big-small-letters',
  'build-a-word',
  'guess',
  'spelling',
  'trace',
  'smallest-to-biggest',
  'pips-maze',
  'float-or-sink',
  'what-comes-next',
  'trace-numbers',
  'trace-shapes',
] as const;

export function isMathsWaveSlug(slug: string | null | undefined): boolean {
  return !!slug && (MATHS_WAVE_SLUGS as readonly string[]).includes(slug);
}

export function isRestWaveSlug(slug: string | null | undefined): boolean {
  return !!slug && (REST_WAVE_SLUGS as readonly string[]).includes(slug);
}

/**
 * Coming soon on the server, but playable here with a local session.
 * Never starts a server play session for these games.
 */
export function comingSoonLocalPlay(slug: string, status: string | undefined): boolean {
  if (status !== 'coming_soon') return false;
  if (!isKeptGameSlug(slug)) return false;
  return isPictureWorldSlug(slug) || isMathsWaveSlug(slug) || isRestWaveSlug(slug);
}

/** Kept so older call sites stay safe. No kept game is always-local. */
export function alwaysLocalPlay(_slug: string): boolean {
  return false;
}

export function gameIsPlayable(slug: string, status: string | undefined): boolean {
  if (!isKeptGameSlug(slug) || status === 'hidden') return false;
  return status === 'live' || comingSoonLocalPlay(slug, status);
}
