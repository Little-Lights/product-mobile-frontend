import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { accountDeletionSchema, exportSchema } from '@/api/schemas';

export function exportFamily(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.account.export.path, { schema: exportSchema, signal });
}

export function getAccountDeletion(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.account.deletionGet.path, { schema: accountDeletionSchema, signal });
}

export function requestAccountDeletion(
  body: { confirm_email: string; acknowledge_family_removal: boolean },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.account.deletionPost.path, {
    body,
    schema: accountDeletionSchema,
    signal,
  });
}

export function cancelAccountDeletion(signal?: AbortSignal) {
  return apiFetch('DELETE', ROUTES.account.deletionDelete.path, {
    schema: accountDeletionSchema,
    signal,
  });
}
