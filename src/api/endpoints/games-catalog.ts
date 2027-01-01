import { apiFetch } from '@/api/client';
import { ApiError } from '@/api/errors';
import { SEED_GAMES_CATALOG } from '@/api/games-seed-catalog';
import {
  localCountDetail,
  localCountPath,
  readCountProgress,
  startedCount,
} from '@/features/games/lib/count-progress';
import { COUNT_WITH_PIP_SLUG, progressLabelFor } from '@/features/games/lib/count-with-pip-stops';
import { deviceTimeZone } from '@/features/games/lib/device-tz';
import { readLocalStarsToday } from '@/features/games/lib/local-stars';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  gamesCatalogSchema,
  gamesDetailSchema,
  gamesPathSchema,
  gamesStarsTodaySchema,
  learnSettingsSchema,
  playSessionEndSchema,
  playSessionEventsResultSchema,
  playSessionStartSchema,
  type GamesCatalog,
  type GamesDetail,
  type GamesPath,
  type PlaySessionMode,
} from '@/api/schemas';

function slugPath(template: string, slug: string): string {
  return template.replace('{slug}', encodeURIComponent(slug));
}

/**
 * Games list for the Learn > Games tab.
 *
 * TEMPORARY: while the Games backend is not built, a 404 falls back to the
 * local seed catalog. Remove the fallback once the backend ships.
 */
export async function getGamesCatalog(childId: number, signal?: AbortSignal): Promise<GamesCatalog> {
  const tz = deviceTimeZone();
  try {
    const catalog = await apiFetch('GET', ROUTES.gamesCatalog.catalog.path, {
      query: childId > 0 ? { child_id: childId, tz } : { tz },
      schema: gamesCatalogSchema,
      signal,
    });
    // The drawing studio is bundled. Respect any explicit server entry, including hidden ones.
    const drawing = SEED_GAMES_CATALOG.topics.flatMap(topic => topic.games).find(game => game.slug === 'draw-with-pip');
    if (drawing && !catalog.topics.some(topic => topic.games.some(game => game.slug === drawing.slug))) {
      const creative = catalog.topics.find(topic => topic.slug === 'thinking-creative');
      creative?.games.push(drawing);
    }
    return catalog;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      // TEMPORARY: show the stars counted on this phone while the backend is missing.
      if (childId > 0) {
        const catalog = { ...SEED_GAMES_CATALOG, stars_today: await readLocalStarsToday(childId) };
        return overlayLocalCountProgress(catalog, childId);
      }
      return SEED_GAMES_CATALOG;
    }
    throw error;
  }
}

async function overlayLocalCountProgress(catalog: GamesCatalog, childId: number): Promise<GamesCatalog> {
  const progress = await readCountProgress(childId);
  if (!startedCount(progress)) return catalog;
  return {
    ...catalog,
    topics: catalog.topics.map((topic) => ({
      ...topic,
      games: topic.games.map((game) =>
        game.slug === COUNT_WITH_PIP_SLUG
          ? { ...game, progress_label: progressLabelFor(progress.current_stop), child_state: game.child_state === 'sleeping' ? game.child_state : 'played' }
          : game,
      ),
    })),
  };
}

export async function getGameDetail(slug: string, childId: number, signal?: AbortSignal): Promise<GamesDetail> {
  const tz = deviceTimeZone();
  try {
    return await apiFetch('GET', slugPath(ROUTES.gamesCatalog.detail.path, slug), {
      query: childId > 0 ? { child_id: childId, tz } : { tz },
      schema: gamesDetailSchema,
      signal,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const seed = SEED_GAMES_CATALOG.topics.flatMap((topic) => topic.games).find((game) => game.slug === slug);
      if (!seed) throw error;
      if (slug === COUNT_WITH_PIP_SLUG) {
        const progress = childId > 0 ? await readCountProgress(childId) : await readCountProgress(0);
        return localCountDetail(progress, seed);
      }
      return {
        game: seed,
        stops: [],
        packs: [],
        progress: { current_stop: 1, current_level: 1, completed_stops: [] },
      };
    }
    throw error;
  }
}

export async function getGamePath(childId: number, slug: string, signal?: AbortSignal): Promise<GamesPath> {
  const path = ROUTES.gamesCatalog.path.path
    .replace('{child_id}', pathId(childId))
    .replace('{slug}', encodeURIComponent(slug));
  try {
    return await apiFetch('GET', path, { schema: gamesPathSchema, signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && slug === COUNT_WITH_PIP_SLUG) {
      return localCountPath(await readCountProgress(childId));
    }
    throw error;
  }
}

export function getStarsToday(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.gamesCatalog.starsToday.path.replace('{child_id}', pathId(childId)), {
    query: { tz: deviceTimeZone() },
    schema: gamesStarsTodaySchema,
    signal,
  });
}

export type PlaySessionStartInput = {
  child_id: number;
  game_slug?: string;
  lesson_id?: number;
  mode: PlaySessionMode;
  planned_minutes: number | null;
  tz?: string;
};

export function startPlaySession(input: PlaySessionStartInput, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.gamesCatalog.sessionStart.path, {
    body: { ...input, tz: input.tz?.trim() || deviceTimeZone() },
    schema: playSessionStartSchema,
    signal,
  });
}

export type PlaySessionEvent = {
  client_event_id: string;
  question_key: string;
  round_step?: number;
  stop_index: number;
  level: number;
  correct: boolean;
  used_hint: boolean;
  answered_at: string;
};

export function sendPlaySessionEvents(sessionId: string, events: PlaySessionEvent[], signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.gamesCatalog.sessionEvents.path.replace('{session_id}', encodeURIComponent(sessionId)), {
    body: { events },
    schema: playSessionEventsResultSchema,
    signal,
  });
}

export type PlaySessionEndReason = 'completed' | 'time_up' | 'unlocked';

export function endPlaySession(
  sessionId: string,
  input: { end_reason: PlaySessionEndReason; ended_at: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.gamesCatalog.sessionEnd.path.replace('{session_id}', encodeURIComponent(sessionId)), {
    body: input,
    schema: playSessionEndSchema,
    signal,
  });
}

export function getLearnSettings(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.gamesCatalog.learnSettings.path, { schema: learnSettingsSchema, signal });
}

export function updateLearnSettings(input: { default_play_minutes: number }, signal?: AbortSignal) {
  return apiFetch('PATCH', ROUTES.gamesCatalog.learnSettingsUpdate.path, {
    body: input,
    schema: learnSettingsSchema,
    signal,
  });
}
