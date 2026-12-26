import { useQuery } from '@tanstack/react-query';

import { getChild, listChildren } from '@/api/endpoints/children';
import { STABLE_STALE_MS } from '@/queries/client';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export function useChildren(enabled = true) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.children,
    queryFn: ({ signal }) => listChildren(signal),
    staleTime: STABLE_STALE_MS,
    enabled: enabled && status === 'signed-in',
    select: (page) => page.children,
  });
}

export function useChild(childId: number) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.child(childId),
    queryFn: ({ signal }) => getChild(childId, signal),
    enabled: childId > 0 && status === 'signed-in',
    staleTime: STABLE_STALE_MS,
  });
}
