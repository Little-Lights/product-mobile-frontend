import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { careDeletedSchema, careItemId, carePermissionsSchema } from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();
const omittedInt = z.number().int().nullable().optional();

export const careNoteSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  title: z.string(),
  body: z.string().optional(),
  tag: z.enum(['School', 'Therapy', 'Home', 'Food']),
  visibility: z.enum(['parents', 'parents_therapist']),
  author_id: omittedInt,
  author_name: z.string().optional(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const careNoteListSchema = z.object({
  child_id: z.number().int(),
  notes: z.array(careNoteSchema),
  permissions: carePermissionsSchema,
});

export type CareNoteRead = z.infer<typeof careNoteSchema>;
export type CareNoteList = z.infer<typeof careNoteListSchema>;

export type MappedCareNote = {
  id: string;
  title: string;
  body: string;
  tag: CareNoteRead['tag'];
  visibility: CareNoteRead['visibility'];
  author: string;
  createdAt: string;
};

export type CareNoteWrite = {
  title: string;
  body: string;
  tag: CareNoteRead['tag'];
  visibility: CareNoteRead['visibility'];
};

export function mapCareNote(row: CareNoteRead): MappedCareNote {
  return {
    id: String(row.id),
    title: row.title,
    body: row.body ?? '',
    tag: row.tag,
    visibility: row.visibility,
    author: row.author_name ?? '',
    createdAt: row.created_at ?? '',
  };
}

function notesPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/notes`;
}

export function listCareNotes(
  childId: number,
  opts?: { q?: string; tag?: string },
  signal?: AbortSignal,
) {
  const query: Record<string, string> = {};
  if (opts?.q) query.q = opts.q;
  if (opts?.tag) query.tag = opts.tag;
  return apiFetch('GET', notesPath(childId), {
    query: Object.keys(query).length ? query : undefined,
    schema: careNoteListSchema,
    signal,
  });
}

export function createCareNote(childId: number, body: CareNoteWrite, signal?: AbortSignal) {
  return apiFetch('POST', notesPath(childId), { body, schema: careNoteSchema, signal });
}

export function patchCareNote(
  childId: number,
  noteId: string | number,
  body: Partial<CareNoteWrite>,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${notesPath(childId)}/${careItemId(noteId)}`, {
    body,
    schema: careNoteSchema,
    signal,
  });
}

export function deleteCareNote(childId: number, noteId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${notesPath(childId)}/${careItemId(noteId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}
