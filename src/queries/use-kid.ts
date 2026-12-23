import { useQuery } from '@tanstack/react-query';

import { listCheers } from '@/api/endpoints/coins';
import { listSchedule } from '@/api/endpoints/learning';
import { keys } from '@/queries/keys';

export function useCheers(childId: number, unseen = false) {
  return useQuery({
    queryKey: [...keys.cheers(childId), unseen ? 'unseen' : 'all'],
    queryFn: ({ signal }) => listCheers(childId, unseen, signal),
    enabled: childId > 0,
  });
}

export function useSchedule(childId: number) {
  return useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
    enabled: childId > 0,
  });
}
