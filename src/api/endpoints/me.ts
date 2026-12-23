import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { ROUTES } from '@/api/ROUTES';
import { meSchema, messageSchema, profilePhotoResultSchema, profileUpdateResultSchema } from '@/api/schemas';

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

export async function uploadProfileAvatar(uri: string, mime = 'image/jpeg', signal?: AbortSignal) {
  const form = new FormData();
  const name = mime.includes('png') ? 'avatar.png' : mime.includes('webp') ? 'avatar.webp' : 'avatar.jpg';
  await appendLocalFile(form, 'avatar_file', uri, name, mime);
  return apiFetch('POST', ROUTES.auth.avatar.path, {
    form,
    schema: profilePhotoResultSchema,
    signal,
  });
}

export function deleteUser(signal?: AbortSignal) {
  return apiFetch('DELETE', ROUTES.auth.deleteUser.path, { schema: messageSchema, signal });
}
