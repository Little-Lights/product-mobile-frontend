import { useEffect, useState } from 'react';

import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type SpacePrefs = {
  playMinutes: number;
  sleepLabel: string;
  quiet: string[];
  coinCap: number;
  sameDevice: boolean;
  calm: boolean;
  aloud: boolean;
  shopOpen: boolean;
};

export const SPACE_DEFAULTS: SpacePrefs = {
  playMinutes: 20,
  sleepLabel: 'Off',
  quiet: [],
  coinCap: 15,
  sameDevice: false,
  calm: false,
  aloud: true,
  shopOpen: true,
};

const QUIET = ['School hours', 'Mealtimes'] as const;
const listeners = new Map<number, Set<(prefs: SpacePrefs) => void>>();
const cache = new Map<number, SpacePrefs>();

function clean(value: Partial<SpacePrefs> | null): SpacePrefs {
  const quiet = Array.isArray(value?.quiet)
    ? value.quiet.filter((row) => (QUIET as readonly string[]).includes(row))
    : SPACE_DEFAULTS.quiet;
  return {
    playMinutes:
      typeof value?.playMinutes === 'number' && value.playMinutes > 0 ? value.playMinutes : SPACE_DEFAULTS.playMinutes,
    sleepLabel:
      typeof value?.sleepLabel === 'string' && value.sleepLabel.trim() ? value.sleepLabel : SPACE_DEFAULTS.sleepLabel,
    quiet,
    coinCap: typeof value?.coinCap === 'number' && value.coinCap > 0 ? value.coinCap : SPACE_DEFAULTS.coinCap,
    sameDevice: value?.sameDevice === true,
    calm: value?.calm === true,
    aloud: typeof value?.aloud === 'boolean' ? value.aloud : SPACE_DEFAULTS.aloud,
    shopOpen: typeof value?.shopOpen === 'boolean' ? value.shopOpen : SPACE_DEFAULTS.shopOpen,
  };
}

function notify(childId: number, prefs: SpacePrefs) {
  cache.set(childId, prefs);
  const subs = listeners.get(childId);
  if (!subs) return;
  for (const fn of subs) fn(prefs);
}

export async function readSpace(childId: number): Promise<SpacePrefs> {
  if (!childId) return { ...SPACE_DEFAULTS };
  const stored = await readDeviceJson<Partial<SpacePrefs>>(`ll.space.${childId}`);
  const parsed = clean(stored);
  cache.set(childId, parsed);
  return parsed;
}

export async function writeSpace(childId: number, prefs: SpacePrefs): Promise<void> {
  if (!childId) return;
  const parsed = clean(prefs);
  notify(childId, parsed);
  await writeDeviceJson(`ll.space.${childId}`, parsed);
}

export function subscribeSpace(childId: number, listener: (prefs: SpacePrefs) => void): () => void {
  if (!childId) return () => {};
  let subs = listeners.get(childId);
  if (!subs) {
    subs = new Set();
    listeners.set(childId, subs);
  }
  subs.add(listener);
  return () => {
    subs?.delete(listener);
    if (subs && subs.size === 0) listeners.delete(childId);
  };
}

export function useSpacePrefs(childId: number): { space: SpacePrefs; loaded: boolean } {
  const [space, setSpace] = useState<SpacePrefs>(() => cache.get(childId) ?? { ...SPACE_DEFAULTS });
  const [loaded, setLoaded] = useState<boolean>(() => childId <= 0 || cache.has(childId));

  useEffect(() => {
    if (!childId) return;
    let live = true;
    void readSpace(childId).then((next) => {
      if (!live) return;
      setSpace(next);
      setLoaded(true);
    });
    const unsub = subscribeSpace(childId, (next) => {
      if (!live) return;
      setSpace(next);
      setLoaded(true);
    });
    return () => {
      live = false;
      unsub();
    };
  }, [childId]);

  return { space: childId > 0 ? space : SPACE_DEFAULTS, loaded: childId > 0 ? loaded : true };
}

/** Parses labels like "7:30 pm" into minutes since midnight, or null for "Off". */
export function parseSleepMinutes(label: string | null | undefined): number | null {
  const text = (label ?? '').trim().toLowerCase();
  if (!text || text === 'off') return null;
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3];
  if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
  if (meridiem === 'pm' && hour !== 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  return hour * 60 + minute;
}

/** True when bedtime is active (from sleepLabel through 6:00 am local time). */
export function isPastBedtime(sleepLabel: string | null | undefined, now = new Date()): boolean {
  const bedtime = parseSleepMinutes(sleepLabel);
  if (bedtime == null) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const wake = 6 * 60;
  if (bedtime >= wake) {
    return minutes >= bedtime || minutes < wake;
  }
  return minutes >= bedtime && minutes < wake;
}

export function quietCount(quiet: string[]): string {
  if (quiet.length === 1) return '1 time';
  return `${quiet.length} times`;
}
