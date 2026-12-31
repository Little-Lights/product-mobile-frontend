import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  endPlaySession,
  getGameDetail,
  getGamePath,
  getGamesCatalog,
  getLearnSettings,
  getStarsToday,
  sendPlaySessionEvents,
  startPlaySession,
  updateLearnSettings,
  type PlaySessionEndReason,
  type PlaySessionEvent,
  type PlaySessionStartInput,
} from '@/api/endpoints/games-catalog';
import { keys } from '@/queries/keys';

export function useGamesCatalog(childId: number) {
  return useQuery({
    queryKey: keys.gamesCatalog(childId),
    queryFn: ({ signal }) => getGamesCatalog(childId, signal),
  });
}

export function useGameDetail(slug: string, childId: number) {
  return useQuery({
    queryKey: keys.gamesDetail(slug, childId),
    queryFn: ({ signal }) => getGameDetail(slug, childId, signal),
    enabled: slug.length > 0,
  });
}

export function useGamePath(childId: number, slug: string) {
  return useQuery({
    queryKey: keys.gamesPath(childId, slug),
    queryFn: ({ signal }) => getGamePath(childId, slug, signal),
    enabled: childId > 0 && slug.length > 0,
  });
}

export function useStarsToday(childId: number) {
  return useQuery({
    queryKey: keys.gamesStarsToday(childId),
    queryFn: ({ signal }) => getStarsToday(childId, signal),
    enabled: childId > 0,
  });
}

export function useLearnSettings() {
  return useQuery({
    queryKey: keys.learnSettings,
    queryFn: ({ signal }) => getLearnSettings(signal),
  });
}

export function useUpdateLearnSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { default_play_minutes: number }) => updateLearnSettings(input),
    onSuccess: (data) => client.setQueryData(keys.learnSettings, data),
  });
}

export function useStartPlaySession() {
  return useMutation({
    mutationFn: (input: PlaySessionStartInput) => startPlaySession(input),
  });
}

export function useSendPlaySessionEvents(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { sessionId: string; events: PlaySessionEvent[] }) =>
      sendPlaySessionEvents(input.sessionId, input.events),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.gamesCatalog(childId) });
      void client.invalidateQueries({ queryKey: keys.gamesStarsToday(childId) });
    },
  });
}

export function useEndPlaySession(childId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { sessionId: string; end_reason: PlaySessionEndReason; ended_at: string }) =>
      endPlaySession(input.sessionId, { end_reason: input.end_reason, ended_at: input.ended_at }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.gamesCatalog(childId) });
      void client.invalidateQueries({ queryKey: keys.gamesStarsToday(childId) });
    },
  });
}
