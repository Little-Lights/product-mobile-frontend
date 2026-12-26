import { useQuery } from '@tanstack/react-query';

import { getMe } from '@/api/endpoints/me';
import { keys } from '@/queries/keys';
import { STABLE_STALE_MS } from '@/queries/client';
import { useSession } from '@/providers/session-provider';

export function useMe() {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.me,
    queryFn: ({ signal }) => getMe(signal),
    staleTime: STABLE_STALE_MS,
    enabled: status === 'signed-in',
  });
}
