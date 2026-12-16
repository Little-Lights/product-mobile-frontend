import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { pathId } from '@/api/ids';
import { noteListSchema, noteReadSchema } from '@/api/schemas';

export type NoteBody = {
  child_id: number;
  kind: 'note' | 'win';
  body: string;
  tag?: string;
  skill_id?: number;
  day_item_id?: number;
  happened_on?: string;
  visible_to_family?: boolean;
};

export function createNote(body: NoteBody, signal?: AbortSignal) {
  return apiFetch('POST', '/api/notes', { body, schema: noteReadSchema, signal });
}

/** Newest first. kind filters to note or win; skill_id filters to one lesson. */
export function listNotes(
  childId: number,
  opts?: { kind?: 'note' | 'win'; skill_id?: number },
  signal?: AbortSignal,
) {
  const query: Record<string, string | number> = {};
  if (opts?.kind) query.kind = opts.kind;
  if (opts?.skill_id != null) query.skill_id = opts.skill_id;
  return apiFetch('GET', `/api/notes/children/${pathId(childId)}`, {
    query: Object.keys(query).length ? query : undefined,
    schema: noteListSchema,
    signal,
  });
}

export async function uploadNotePhoto(noteId: number, uri: string, mime = 'image/jpeg', signal?: AbortSignal) {
  const form = new FormData();
  const name = mime.includes('png') ? 'photo.png' : mime.includes('webp') ? 'photo.webp' : 'photo.jpg';
  await appendLocalFile(form, 'photo_file', uri, name, mime);
  return apiFetch('POST', `/api/notes/${pathId(noteId)}/photo`, {
    form,
    schema: noteReadSchema,
    signal,
  });
}
