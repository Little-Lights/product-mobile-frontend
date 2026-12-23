import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import { accessHistorySchema, type AccessHistoryRead } from '@/api/schemas';

export function getAccessHistory(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.care.accessHistory.path.replace('{child_id}', pathId(childId)), {
    schema: accessHistorySchema,
    signal,
  });
}

export type { AccessHistoryRead };
