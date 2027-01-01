import { countStopByIndex, countStopCount } from '@/features/games/lib/count-with-pip-stops';

/**
 * Count with Pip adaptive rules. Pure, so tests can run without device storage.
 */

export type CountProgress = {
  current_stop: number;
  current_level: number;
  correct_streak: number;
  wrong_streak: number;
  completed_stops: number[];
  recent: { correct: boolean; used_hint: boolean }[];
};

export function emptyCountProgress(): CountProgress {
  return {
    current_stop: 1,
    current_level: 1,
    correct_streak: 0,
    wrong_streak: 0,
    completed_stops: [],
    recent: [],
  };
}

export function applyCountAdaptive(
  progress: CountProgress,
  correct: boolean,
  totalStops = countStopCount(),
  roundComplete?: boolean,
): { progress: CountProgress; level_changed: 'up' | 'down' | null; stop_opened: number | null } {
  const next: CountProgress = {
    ...progress,
    completed_stops: [...progress.completed_stops],
    recent: [...progress.recent],
  };
  let level_changed: 'up' | 'down' | null = null;
  let stop_opened: number | null = null;
  const lastLevel = countStopByIndex(next.current_stop).levels;
  const stopTotal = Math.max(1, totalStops);

  if (roundComplete != null && !(correct && roundComplete)) {
    return { progress: next, level_changed: null, stop_opened: null };
  }
  if (correct) {
    next.wrong_streak = 0;
    next.correct_streak += 1;
    if (roundComplete || next.correct_streak >= 3) {
      if (next.current_level < lastLevel) {
        next.current_level += 1;
        level_changed = 'up';
      } else {
        if (!next.completed_stops.includes(next.current_stop)) {
          next.completed_stops.push(next.current_stop);
          next.completed_stops.sort((a, b) => a - b);
        }
        if (next.current_stop < stopTotal) {
          next.current_stop += 1;
          next.current_level = 1;
          stop_opened = next.current_stop;
          level_changed = 'up';
        } else {
          next.current_level = lastLevel;
          level_changed = null;
        }
      }
      next.correct_streak = 0;
      next.wrong_streak = 0;
    }
  } else {
    next.correct_streak = 0;
    next.wrong_streak += 1;
    if (next.wrong_streak >= 2) {
      if (next.current_level > 1) {
        next.current_level -= 1;
        level_changed = 'down';
      }
      next.correct_streak = 0;
      next.wrong_streak = 0;
    }
  }

  return { progress: next, level_changed, stop_opened };
}
