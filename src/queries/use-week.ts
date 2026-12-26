import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { getWeek } from '@/api/endpoints/routine';
import { isOffline } from '@/api/errors';
import { weekSchema, type WeekPlan } from '@/api/schemas';
import { deviceTimeZone } from '@/features/today/lib/format';
import { withWeekLessons } from '@/features/today/lib/lessons';
import { cacheGet, cachePut } from '@/offline/store';
import { keys } from '@/queries/keys';

const weekCacheSchema = z.object({
  savedAt: z.string(),
  week: weekSchema,
});

function weekCacheKey(childId: number, start: string): string {
  return `week:${childId}:${start}`;
}

export async function loadWeek(childId: number, tz: string, start: string, signal?: AbortSignal): Promise<WeekPlan> {
  try {
    const week = await withWeekLessons(childId, await getWeek(childId, tz, start, signal), signal);
    const savedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    await cachePut(weekCacheKey(childId, start), JSON.stringify({ savedAt, week }));
    return week;
  } catch (error) {
    if (!isOffline(error)) throw error;
    const raw = await cacheGet(weekCacheKey(childId, start));
    if (!raw) throw error;
    try {
      const parsed = weekCacheSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data.week;
    } catch {
      // The saved week could not be read.
    }
    throw error;
  }
}

export function useWeek(childId: number, start: string) {
  const tz = deviceTimeZone();
  return useQuery({
    queryKey: keys.week(childId, start, tz),
    queryFn: ({ signal }) => loadWeek(childId, tz, start, signal),
    enabled: childId > 0 && Boolean(start),
  });
}

export function useCachedWeek(childId: number, start: string): { savedAt: string; week: WeekPlan } | null {
  const [cached, setCached] = useState<{ savedAt: string; week: WeekPlan } | null>(null);
  useEffect(() => {
    let live = true;
    void cacheGet(weekCacheKey(childId, start))
      .then((raw) => {
        if (!live || !raw) {
          if (live) setCached(null);
          return;
        }
        try {
          const parsed = weekCacheSchema.safeParse(JSON.parse(raw));
          if (live) setCached(parsed.success ? parsed.data : null);
        } catch {
          if (live) setCached(null);
        }
      })
      .catch(() => {
        if (live) setCached(null);
      });
    return () => {
      live = false;
    };
  }, [childId, start]);
  return cached;
}

export function useRefreshPlans(childId: number) {
  const client = useQueryClient();
  return (itemId?: number) => {
    void client.invalidateQueries({ queryKey: ['week', childId] });
    void client.invalidateQueries({ queryKey: ['day', childId] });
    void client.invalidateQueries({ queryKey: keys.dayItems(childId) });
    void client.invalidateQueries({ queryKey: ['summary', childId] });
    void client.invalidateQueries({ queryKey: ['coins', childId] });
    if (itemId) void client.invalidateQueries({ queryKey: keys.dayItem(itemId) });
  };
}
