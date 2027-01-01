import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

const keyFor = (childId: number, slug: string) => `ll.games.level.${childId}.${slug}`;
export async function readGameLevel(childId: number, slug: string, fallback = 1): Promise<number> {
  const saved = await readDeviceJson<number>(keyFor(childId, slug));
  if (saved === 1 || saved === 2 || saved === 3) return saved;
  return Math.min(3, Math.max(1, fallback));
}

export async function writeGameLevel(childId: number, slug: string, level: number): Promise<void> {
  await writeDeviceJson(keyFor(childId, slug), Math.max(1, Math.min(3, level)));
}
