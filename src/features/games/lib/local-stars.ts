import type { GamesStarsToday } from '@/api/schemas';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

/**
 * TEMPORARY: stars counted on this phone while the Games backend is not built.
 * Same rules as the server: at most 300 game stars a day. Stars are the one balance.
 */

export const DAILY_STAR_CAP = 300;

export type LocalStars = {
  day: string;
  earned: number;
  balance: number;
  rounds: Record<string, number>;
};

export const starsKey = (childId: number) => `ll.games.stars.${childId}`;

function today(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export async function readLocalStars(childId: number): Promise<LocalStars> {
  const saved = await readDeviceJson<LocalStars>(starsKey(childId));
  const base: LocalStars = saved ?? { day: today(), earned: 0, balance: 0, rounds: {} };
  if (base.day !== today()) return { ...base, day: today(), earned: 0, rounds: {} };
  return { ...base, rounds: base.rounds ?? {} };
}

export async function writeLocalStars(childId: number, stars: LocalStars): Promise<void> {
  await writeDeviceJson(starsKey(childId), stars);
}

/** Stars counted on this phone today, for when the server has no games endpoints yet. */
export async function readLocalStarsToday(childId: number): Promise<GamesStarsToday> {
  const stars = await readLocalStars(childId);
  return { earned: stars.earned, cap: DAILY_STAR_CAP, balance: stars.balance };
}

