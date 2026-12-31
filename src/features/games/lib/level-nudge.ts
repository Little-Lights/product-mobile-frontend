import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type LevelNudge = -1 | 0 | 1;

const keyFor = (childId: number, slug: string) => `ll.games.levelNudge.${childId}.${slug}`;

export async function readLevelNudge(childId: number, slug: string): Promise<LevelNudge> {
  const saved = await readDeviceJson<LevelNudge>(keyFor(childId, slug));
  if (saved === -1 || saved === 1) return saved;
  return 0;
}

export async function writeLevelNudge(childId: number, slug: string, nudge: LevelNudge): Promise<void> {
  await writeDeviceJson(keyFor(childId, slug), nudge);
}

export function applyLevelNudge(level: number, nudge: LevelNudge): number {
  return Math.max(1, Math.min(3, level + nudge));
}
