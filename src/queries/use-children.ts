import { useQuery } from '@tanstack/react-query';

import { getChild, listChildren } from '@/api/endpoints/children';
import { STABLE_STALE_MS } from '@/queries/client';
import { keys } from '@/queries/keys';

export function useChildren(enabled = true) {
  return useQuery({
    queryKey: keys.children,
    queryFn: ({ signal }) => listChildren(signal),
    staleTime: STABLE_STALE_MS,
    enabled,
    select: (page) => page.children,
  });
}

export function useChild(childId: number) {
  return useQuery({
    queryKey: keys.child(childId),
    queryFn: ({ signal }) => getChild(childId, signal),
    enabled: childId > 0,
    staleTime: STABLE_STALE_MS,
  });
}
