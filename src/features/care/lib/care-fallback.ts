import { isOffline } from '@/api/errors';

/** Care reads may use the last successful server cache only while the phone is offline. */
export function canFallbackCareRead(error: unknown): boolean {
  return isOffline(error);
}
