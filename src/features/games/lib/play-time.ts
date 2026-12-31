import { ApiError } from '@/api/errors';
import { getLearnSettings, updateLearnSettings } from '@/api/endpoints/games-catalog';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

/**
 * Default play time for Hand to Rick.
 *
 * The server keeps default_play_minutes (5 to 60, steps of 5). "Until the game
 * ends" has no server value, so that choice is kept on this phone. While the
 * backend returns 404, the minutes are kept on this phone too.
 */

export const PLAY_TIME_MIN = 5;
export const PLAY_TIME_MAX = 60;
export const PLAY_TIME_STEP = 5;
export const DEFAULT_PLAY_MINUTES = 15;

/** null minutes means "Until the game ends". */
export type PlayTimeChoice = { minutes: number | null };

const LOCAL_KEY = 'll.games.playTime';

type LocalPlayTime = { minutes: number | null };

export function clampPlayMinutes(value: number): number {
  const stepped = Math.round(value / PLAY_TIME_STEP) * PLAY_TIME_STEP;
  return Math.min(PLAY_TIME_MAX, Math.max(PLAY_TIME_MIN, stepped));
}

export function playTimeLabel(minutes: number | null): string {
  return minutes == null ? 'Until the game ends' : `${minutes} min`;
}

function isMissingBackend(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 405 || error.status === 501);
}

async function readLocal(): Promise<LocalPlayTime | null> {
  const saved = await readDeviceJson<LocalPlayTime>(LOCAL_KEY);
  if (!saved) return null;
  if (saved.minutes == null) return { minutes: null };
  if (typeof saved.minutes === 'number') return { minutes: clampPlayMinutes(saved.minutes) };
  return null;
}

export async function loadDefaultPlayTime(): Promise<PlayTimeChoice> {
  const local = await readLocal();
  if (local && local.minutes == null) return { minutes: null };
  try {
    const settings = await getLearnSettings();
    return { minutes: clampPlayMinutes(settings.default_play_minutes) };
  } catch (error) {
    if (isMissingBackend(error)) return { minutes: local?.minutes ?? DEFAULT_PLAY_MINUTES };
    // Offline or another error: use what this phone remembers.
    return { minutes: local?.minutes ?? DEFAULT_PLAY_MINUTES };
  }
}

export async function saveDefaultPlayTime(choice: PlayTimeChoice): Promise<void> {
  if (choice.minutes == null) {
    await writeDeviceJson(LOCAL_KEY, { minutes: null } satisfies LocalPlayTime);
    return;
  }
  const minutes = clampPlayMinutes(choice.minutes);
  await writeDeviceJson(LOCAL_KEY, { minutes } satisfies LocalPlayTime);
  try {
    await updateLearnSettings({ default_play_minutes: minutes });
  } catch (error) {
    if (isMissingBackend(error)) return;
    // Saved on this phone; the server will be updated next time if it can be.
  }
}
