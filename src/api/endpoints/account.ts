import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { accountConsentSchema, accountDeletionSchema, exportSchema } from '@/api/schemas';

export const CURRENT_PRIVACY_POLICY_VERSION = '2026-12';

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
export function getAccountConsent(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.account.consentGet.path, { schema: accountConsentSchema, signal });
}

export function saveAccountConsent(
  body: {
    privacy_policy_version?: string;
    terms_agreed?: boolean;
    privacy_agreed?: boolean;
    data_processing_agreed?: boolean;
    product_updates_agreed?: boolean;
  },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', ROUTES.account.consentPatch.path, {
    body,
    schema: accountConsentSchema,
    signal,
  });
}
