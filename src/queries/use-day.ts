import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { listPeople } from '@/api/endpoints/children';
import { getDay, getDayItem, getItemHistory, getRoutine, listRoutines } from '@/api/endpoints/routine';
import { daySchema, type DayPlan } from '@/api/schemas';
import { cacheGet, cachePut } from '@/offline/store';
import { keys } from '@/queries/keys';
import { deviceTimeZone } from '@/features/today/format';
import { z } from 'zod';

const dayCacheSchema = z.object({
  savedAt: z.string(),
  day: daySchema,
});

function dayCacheKey(childId: number): string {
  return `day:${childId}`;
}

export function useDay(childId: number) {
  const tz = deviceTimeZone();
  return useQuery({
    queryKey: keys.day(childId, tz),
    queryFn: async ({ signal }) => {
      const day = await getDay(childId, tz, signal);
      const savedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      await cachePut(dayCacheKey(childId), JSON.stringify({ savedAt, day }));
      return day;
    },
    enabled: childId > 0,
  });
}

export function useCachedDay(childId: number): { savedAt: string; day: DayPlan } | null {
  const [cached, setCached] = useState<{ savedAt: string; day: DayPlan } | null>(null);
  useEffect(() => {
    let live = true;
    void cacheGet(dayCacheKey(childId))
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
  }, [childId]);
  return cached;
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
  const tz = deviceTimeZone();
  return () => {
    void client.invalidateQueries({ queryKey: keys.day(childId, tz) });
  };
}
