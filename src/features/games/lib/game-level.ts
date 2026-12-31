import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

const keyFor = (childId: number, slug: string) => `ll.games.level.${childId}.${slug}`;
const streakKey = (childId: number, slug: string) => `ll.games.levelStreak.${childId}.${slug}`;
const missKey = (childId: number, slug: string) => `ll.games.levelMiss.${childId}.${slug}`;

export async function readGameLevel(childId: number, slug: string): Promise<number> {
  const saved = await readDeviceJson<number>(keyFor(childId, slug));
  if (saved === 2 || saved === 3) return saved;
  return 1;
}

export async function writeGameLevel(childId: number, slug: string, level: number): Promise<void> {
  await writeDeviceJson(keyFor(childId, slug), Math.max(1, Math.min(3, level)));
}

/** Three right answers open the next level. Two misses in a row step down. Always 1-3. */
export async function noteGameLevelAnswer(childId: number, slug: string, correct: boolean): Promise<number> {
  const saved = await readGameLevel(childId, slug);
  if (correct) {
    await writeDeviceJson(missKey(childId, slug), 0);
    const streak = ((await readDeviceJson<number>(streakKey(childId, slug))) ?? 0) + 1;
    if (streak >= 3 && saved < 3) {
      await writeDeviceJson(streakKey(childId, slug), 0);
      const opened = saved + 1;
      await writeGameLevel(childId, slug, opened);
      return opened;
    }
    await writeDeviceJson(streakKey(childId, slug), streak);
    return saved;
  }
  await writeDeviceJson(streakKey(childId, slug), 0);
  const misses = ((await readDeviceJson<number>(missKey(childId, slug))) ?? 0) + 1;
  if (misses >= 2 && saved > 1) {
    await writeDeviceJson(missKey(childId, slug), 0);
    const down = saved - 1;
    await writeGameLevel(childId, slug, down);
    return down;
  }
  await writeDeviceJson(missKey(childId, slug), misses);
  return saved;
}
