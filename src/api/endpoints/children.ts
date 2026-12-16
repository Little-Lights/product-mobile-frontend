import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import { childListSchema, childReadSchema, messageSchema, peopleSchema } from '@/api/schemas';

export function listChildren(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.child.list.path, { schema: childListSchema, signal });
}

export function getChild(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/child/${pathId(childId)}`, { schema: childReadSchema, signal });
}

export function createChild(
  input: { name: string; birth_date?: string; pronouns?: string; calls_you?: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.child.create.path, { body: input, schema: childReadSchema, signal });
}

export async function uploadChildAvatar(childId: number, uri: string, mime = 'image/jpeg', signal?: AbortSignal) {
  const form = new FormData();
  const name = mime.includes('png') ? 'avatar.png' : mime.includes('webp') ? 'avatar.webp' : 'avatar.jpg';
  await appendLocalFile(form, 'avatar_file', uri, name, mime);
  return apiFetch('POST', `/api/child/${pathId(childId)}/avatar`, {
    form,
    schema: childReadSchema,
    signal,
  });
}

export type ChildDetailsPatch = {
  name?: string;
  birth_date?: string | null;
  pronouns?: string | null;
  calls_you?: string | null;
  story?: string[];
  story_note?: string | null;
  loves?: string[];
  communication?: string[];
  communication_note?: string | null;
};

export function patchChildDetails(childId: number, input: ChildDetailsPatch, signal?: AbortSignal) {
  return apiFetch('PATCH', `/api/child/${pathId(childId)}/details`, {
    body: input,
    schema: childReadSchema,
    signal,
  });
}

export function listPeople(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/child/${pathId(childId)}/people`, { schema: peopleSchema, signal });
}

export function deleteChild(childId: number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/child/${pathId(childId)}`, { schema: messageSchema, signal });
}
