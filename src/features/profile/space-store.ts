import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type SpacePrefs = {
  playMinutes: number;
  sleepLabel: string;
  quiet: string[];
  coinCap: number;
  sameDevice: boolean;
  calm: boolean;
  aloud: boolean;
};

export const SPACE_DEFAULTS: SpacePrefs = {
  playMinutes: 20,
  sleepLabel: '7:30 pm',
  quiet: ['School hours', 'Mealtimes'],
  coinCap: 15,
  sameDevice: false,
  calm: false,
  aloud: false,
};

const QUIET = ['School hours', 'Mealtimes'] as const;

function clean(value: Partial<SpacePrefs> | null): SpacePrefs {
  const quiet = Array.isArray(value?.quiet) ? value.quiet.filter((row) => (QUIET as readonly string[]).includes(row)) : SPACE_DEFAULTS.quiet;
  return {
    playMinutes: typeof value?.playMinutes === 'number' && value.playMinutes > 0 ? value.playMinutes : SPACE_DEFAULTS.playMinutes,
    sleepLabel: typeof value?.sleepLabel === 'string' && value.sleepLabel.trim() ? value.sleepLabel : SPACE_DEFAULTS.sleepLabel,
    quiet,
    coinCap: typeof value?.coinCap === 'number' && value.coinCap > 0 ? value.coinCap : SPACE_DEFAULTS.coinCap,
    sameDevice: value?.sameDevice === true,
    calm: value?.calm === true,
    aloud: value?.aloud === true,
  };
}

export async function readSpace(childId: number): Promise<SpacePrefs> {
  if (!childId) return { ...SPACE_DEFAULTS };
  const stored = await readDeviceJson<Partial<SpacePrefs>>(`ll.space.${childId}`);
  return clean(stored);
}

export async function writeSpace(childId: number, prefs: SpacePrefs): Promise<void> {
  if (!childId) return;
  await writeDeviceJson(`ll.space.${childId}`, prefs);
}

export function quietCount(quiet: string[]): string {
  if (quiet.length === 1) return '1 time';
  return `${quiet.length} times`;
}
