import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { listPeople } from '@/api/endpoints/children';
import { getDay, getDayItem, getItemHistory, getRoutine, listDayItems, listRoutines } from '@/api/endpoints/routine';
import { daySchema, type DayPlan } from '@/api/schemas';
import { deviceTimeZone } from '@/features/today/lib/format';
import { withDayLessons } from '@/features/today/lib/lessons';
import { cacheGet, cachePut } from '@/offline/store';
import { keys } from '@/queries/keys';

const dayCacheSchema = z.object({
  savedAt: z.string(),
  day: daySchema,
});

function dayCacheKey(childId: number, on?: string): string {
  return on ? `day:${childId}:${on}` : `day:${childId}`;
}

export function useDay(childId: number, on?: string) {
  const tz = deviceTimeZone();
  return useQuery({
    queryKey: keys.day(childId, tz, on),
    queryFn: async ({ signal }) => {
      const day = await withDayLessons(childId, await getDay(childId, tz, on, signal), signal);
      const savedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      await cachePut(dayCacheKey(childId, on), JSON.stringify({ savedAt, day }));
      return day;
    },
    enabled: childId > 0,
  });
}

export function useCachedDay(childId: number, on?: string): { savedAt: string; day: DayPlan } | null {
  const [cached, setCached] = useState<{ savedAt: string; day: DayPlan } | null>(null);
  useEffect(() => {
    let live = true;
    void cacheGet(dayCacheKey(childId, on))
      .then((raw) => {
        if (!live || !raw) {
          if (live) setCached(null);
          return;
        }
        try {
          const parsed = dayCacheSchema.safeParse(JSON.parse(raw));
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
  }, [childId, on]);
  return cached;
}

export function useDayItems(childId: number) {
  return useQuery({
    queryKey: keys.dayItems(childId),
    queryFn: ({ signal }) => listDayItems(childId, signal),
    enabled: childId > 0,
  });
}

export function useDayItem(itemId: number) {
  return useQuery({
    queryKey: keys.dayItem(itemId),
    queryFn: ({ signal }) => getDayItem(itemId, signal),
    enabled: itemId > 0,
  });
}

export function useItemHistory(itemId: number) {
  return useQuery({
    queryKey: keys.history(itemId),
    queryFn: ({ signal }) => getItemHistory(itemId, signal),
    enabled: itemId > 0,
  });
}

export function useRoutines(childId: number) {
  return useQuery({
    queryKey: keys.routines(childId),
    queryFn: ({ signal }) => listRoutines(childId, signal),
    enabled: childId > 0,
  });
}

export function useRoutine(routineId: number) {
  return useQuery({
    queryKey: keys.routine(routineId),
    queryFn: ({ signal }) => getRoutine(routineId, signal),
    enabled: routineId > 0,
  });
}

export function usePeople(childId: number) {
  return useQuery({
    queryKey: keys.people(childId),
    queryFn: ({ signal }) => listPeople(childId, signal),
    enabled: childId > 0,
  });
}

export function useRefreshDay(childId: number) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['day', childId] });
    void client.invalidateQueries({ queryKey: ['week', childId] });
    void client.invalidateQueries({ queryKey: keys.dayItems(childId) });
    void client.invalidateQueries({ queryKey: ['summary', childId] });
    void client.invalidateQueries({ queryKey: ['coins', childId] });
  };
}
