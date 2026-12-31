import { useQuery } from '@tanstack/react-query';

import { listSchedule } from '@/api/endpoints/learning';
import { keys } from '@/queries/keys';

export function useSchedule(childId: number) {
  return useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
    enabled: childId > 0,
  });
}
