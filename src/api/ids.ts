import { ApiError, messageFor } from '@/api/errors';

export function pathId(id: number): string {
  if (!Number.isInteger(id) || id < 1) {
    throw new ApiError({ status: 0, code: 'bad_request', message: messageFor('internal_error') });
  }
  return String(id);
}
