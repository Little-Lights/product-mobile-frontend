import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { meSchema, messageSchema, profileUpdateResultSchema } from '@/api/schemas';

export function getMe(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.auth.me.path, { schema: meSchema, signal });
}

export function updateProfileName(name: string, signal?: AbortSignal) {
  const form = new FormData();
  form.append('name', name);
  return apiFetch('PATCH', ROUTES.auth.profileUpdate.path, {
    form,
    schema: profileUpdateResultSchema,
    signal,
  });
}

export function deleteUser(signal?: AbortSignal) {
  return apiFetch('DELETE', ROUTES.auth.deleteUser.path, { schema: messageSchema, signal });
}
