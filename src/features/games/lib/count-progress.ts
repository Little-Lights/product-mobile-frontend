import type { GamesDetail, GamesPath } from '@/api/schemas';
import { applyCountAdaptive, emptyCountProgress, type CountProgress } from '@/features/games/lib/count-adaptive';
import { COUNT_WITH_PIP_SLUG, countStopByIndex, countStopCount, countStops, progressLabelFor } from '@/features/games/lib/count-with-pip-stops';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

/**
 * Count with Pip progress on this phone, used while the Games backend answers 404.
 * Same adaptive rules as the server.
 */

export type { CountProgress };
export { applyCountAdaptive, emptyCountProgress };

const keyFor = (childId: number) => `ll.games.countProgress.${childId}`;

export async function readCountProgress(childId: number): Promise<CountProgress> {
  const saved = await readDeviceJson<CountProgress>(keyFor(childId));
  if (!saved) return emptyCountProgress();
  return {
    current_stop: Math.max(1, saved.current_stop || 1),
    current_level: Math.max(1, saved.current_level || 1),
    correct_streak: saved.correct_streak || 0,
    wrong_streak: saved.wrong_streak || 0,
    completed_stops: Array.isArray(saved.completed_stops) ? saved.completed_stops : [],
    recent: Array.isArray(saved.recent) ? saved.recent.slice(-10) : [],
  };
}

export async function writeCountProgress(childId: number, progress: CountProgress): Promise<void> {
  await writeDeviceJson(keyFor(childId), progress);
}

/** Pause-menu Easier / Harder for Count with Pip. Does not touch game-level.ts. */
export async function writeCountLevel(childId: number, level: number): Promise<CountProgress> {
  const current = await readCountProgress(childId);
  const next = { ...current, current_level: Math.max(1, Math.min(3, level)), correct_streak: 0, wrong_streak: 0 };
  await writeCountProgress(childId, next);
  return next;
}

export function howDoing(recent: { correct: boolean; used_hint: boolean }[]): string {
  if (recent.length < 3) return 'Just starting';
  const slice = recent.slice(-10);
  const correct = slice.filter((row) => row.correct).length;
  const hints = slice.filter((row) => row.used_hint).length;
  const ratio = correct / slice.length;
  if (ratio >= 0.7) return hints ? 'Mostly right, sometimes needs a hint' : 'Mostly right';
  if (ratio >= 0.4) return 'Getting there, needs a few tries';
  return 'Needs a few tries';
}

export function localCountPath(progress: CountProgress, gameName = 'Count with Pip'): GamesPath {
  const completed = new Set(progress.completed_stops);
  const current = progress.current_stop;
  return {
    game_name: gameName,
    total_stops: countStopCount(),
    done_count: completed.size,
    stops: countStops().map((stop) => {
      let state: 'done' | 'current' | 'next' | 'later' = 'later';
      if (completed.has(stop.index)) state = 'done';
      else if (stop.index === current) state = 'current';
      else if (stop.index === current + 1) state = 'next';
      return { index: stop.index, title: stop.title, state };
    }),
    current: {
      index: current,
      title: countStopByIndex(current).title,
      learning_now: countStopByIndex(current).parent_description,
      how_doing: howDoing(progress.recent),
    },
  };
}

export function localCountDetail(progress: CountProgress, game: GamesDetail['game']): GamesDetail {
  return {
    game: {
      ...game,
      progress_label: progressLabelFor(progress.current_stop),
    },
    stops: countStops().map((stop) => ({
      index: stop.index,
      slug: stop.slug,
      title: stop.title,
      parent_description: stop.parent_description,
      levels: stop.levels,
      rules: { ...stop.rules },
    })),
    packs: [],
    progress: {
      current_stop: progress.current_stop,
      current_level: progress.current_level,
      completed_stops: progress.completed_stops,
    },
  };
}

export async function recordLocalCountAnswer(
  childId: number,
  correct: boolean,
  usedHint: boolean,
  stopIndex?: number,
  roundComplete?: boolean,
): Promise<{ progress: CountProgress; level_changed: 'up' | 'down' | null; stop_opened: number | null }> {
  const current = await readCountProgress(childId);
  // Replaying an earlier (or later) stop must not move the current stop, level or streaks.
  if (stopIndex != null && stopIndex !== current.current_stop) {
    return { progress: current, level_changed: null, stop_opened: null };
  }
  const withRecent: CountProgress = {
    ...current,
    recent: [...current.recent, { correct, used_hint: usedHint }].slice(-10),
  };
  const result = applyCountAdaptive(withRecent, correct, countStopCount(), roundComplete);
  await writeCountProgress(childId, result.progress);
  return result;
}

export async function syncCountProgressFromServer(
  childId: number,
  progress: { current_stop: number; current_level: number; completed_stops: number[] },
  correct: boolean,
  usedHint: boolean,
): Promise<void> {
  const current = await readCountProgress(childId);
  await writeCountProgress(childId, {
    ...current,
    current_stop: progress.current_stop || current.current_stop,
    current_level: progress.current_level || current.current_level,
    completed_stops: progress.completed_stops ?? current.completed_stops,
    recent: [...current.recent, { correct, used_hint: usedHint }].slice(-10),
  });
}

export function startedCount(progress: CountProgress): boolean {
  return progress.current_stop > 1 || progress.current_level > 1 || progress.completed_stops.length > 0 || progress.recent.length > 0;
}

export { COUNT_WITH_PIP_SLUG };
