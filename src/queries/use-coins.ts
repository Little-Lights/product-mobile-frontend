import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import {
  approveAllCoins,
  askTreat,
  buyShopItem,
  decideCoinRequest,
  finishTreat,
  listCoinRequests,
  listItems,
  listRewards,
  listTreats,
  patchCoinPrefs,
  readJar,
  readShop,
} from '@/api/endpoints/coins';
import { getSummary, listRoutines, patchRoutine } from '@/api/endpoints/routine';
import { summarySchema, type Summary } from '@/api/schemas';
import { deviceTimeZone } from '@/features/today/lib/format';
import { cacheGet, cachePut } from '@/offline/store';
import { keys } from '@/queries/keys';

const summaryCache = z.object({ savedAt: z.string(), summary: summarySchema });

function summaryKey(childId: number, range: string): string {
  return `summary:${childId}:${range}`;
}

function refreshChild(client: ReturnType<typeof useQueryClient>, childId: number) {
  void client.invalidateQueries({ queryKey: ['day', childId] });
  void client.invalidateQueries({ queryKey: ['summary', childId] });
  void client.invalidateQueries({ queryKey: ['coins', childId] });
  void client.invalidateQueries({ queryKey: ['routines', childId] });
}

export function useSummary(childId: number, range: 'day' | 'week') {
  const tz = deviceTimeZone();
  return useQuery({
    queryKey: keys.summary(childId, range, tz),
    queryFn: async ({ signal }) => {
      const summary = await getSummary(childId, range, tz, signal);
      const savedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      await cachePut(summaryKey(childId, range), JSON.stringify({ savedAt, summary }));
      return summary;
    },
    enabled: childId > 0,
  });
}

export function useCachedSummary(childId: number, range: 'day' | 'week'): { savedAt: string; summary: Summary } | null {
  const [cached, setCached] = useState<{ savedAt: string; summary: Summary } | null>(null);
  useEffect(() => {
    let live = true;
    void cacheGet(summaryKey(childId, range))
      .then((raw) => {
        if (!live || !raw) {
          if (live) setCached(null);
          return;
        }
        const parsed = summaryCache.safeParse(JSON.parse(raw));
        if (live) setCached(parsed.success ? parsed.data : null);
      })
      .catch(() => {
        if (live) setCached(null);
      });
    return () => {
      live = false;
    };
  }, [childId, range]);
  return cached;
}

export function useRoutines(childId: number) {
  return useQuery({
    queryKey: keys.routines(childId),
    queryFn: ({ signal }) => listRoutines(childId, signal),
    enabled: childId > 0,
  });
}

export function useCoinRequests(childId: number, status?: 'PENDING' | 'APPROVED' | 'NOT_YET') {
  return useQuery({
    queryKey: [...keys.coinRequests(childId), status ?? 'all'],
    queryFn: ({ signal }) => listCoinRequests(childId, status, signal),
    enabled: childId > 0,
  });
}

export function useRewards(childId: number) {
  return useQuery({
    queryKey: keys.rewards(childId),
    queryFn: ({ signal }) => listRewards(childId, signal),
    enabled: childId > 0,
  });
}

export function useJar(childId: number) {
  return useQuery({
    queryKey: keys.coinJar(childId),
    queryFn: ({ signal }) => readJar(childId, signal),
    enabled: childId > 0,
  });
}

export function useTreats(childId: number, status?: 'ASKED' | 'DONE') {
  return useQuery({
    queryKey: [...keys.treats(childId), status ?? 'all'],
    queryFn: ({ signal }) => listTreats(childId, status, signal),
    enabled: childId > 0,
  });
}

export function useDecideCoins(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; decision: 'APPROVED' | 'NOT_YET' }) =>
      decideCoinRequest(input.id, { child_id: childId, decision: input.decision, via: 'PHONE' }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useApproveAll(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => approveAllCoins(childId, ids),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useCoinPrefs(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (autoApprove: boolean) => patchCoinPrefs(childId, { auto_approve: autoApprove }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useShop() {
  return useQuery({
    queryKey: keys.shop,
    queryFn: ({ signal }) => readShop(signal),
  });
}

export function useChildItems(childId: number) {
  return useQuery({
    queryKey: keys.coinItems(childId),
    queryFn: ({ signal }) => listItems(childId, signal),
    enabled: childId > 0,
  });
}

export function useBuyItem(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; itemId: string }) =>
      buyShopItem({ id: input.id, child_id: childId, item_id: input.itemId }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useSetGoal(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (rewardId: number) => patchCoinPrefs(childId, { goal_reward_id: rewardId }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useSetWear(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => patchCoinPrefs(childId, { wear: itemId }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useAskTreat(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; rewardId: number }) =>
      askTreat({ id: input.id, child_id: childId, reward_id: input.rewardId }),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useFinishTreat(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (treatId: string) => finishTreat(treatId),
    onSuccess: () => refreshChild(client, childId),
  });
}

export function useMoveRoutine(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (routineId: number) => patchRoutine(routineId, { help_level: '2' }),
    onSuccess: () => refreshChild(client, childId),
  });
}
