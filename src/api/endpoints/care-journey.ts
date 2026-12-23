import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { pathId } from '@/api/ids';
import { careDeletedSchema, careItemId, carePermissionsSchema } from '@/api/endpoints/care-lighthouse';
import { mediaUrl } from '@/utils/media';

const omittedString = z.string().nullable().optional();
const omittedInt = z.number().int().nullable().optional();

export const journeyMomentSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  title: z.string(),
  body: z.string().optional(),
  tag: z.enum(['Milestone', 'From Today', 'School', 'Home', 'Therapy', 'Medical', 'Progress']),
  date_iso: z.string(),
  author_id: omittedInt,
  author_name: z.string().optional(),
  photo_url: omittedString,
  created_at: omittedString,
  updated_at: omittedString,
});

export const journeyListSchema = z.object({
  child_id: z.number().int(),
  moments: z.array(journeyMomentSchema),
  permissions: carePermissionsSchema,
});

export type JourneyMomentRead = z.infer<typeof journeyMomentSchema>;
export type JourneyList = z.infer<typeof journeyListSchema>;

export type MappedJourneyMoment = {
  id: string;
  title: string;
  body: string;
  tag: JourneyMomentRead['tag'];
  dateISO: string;
  author: string;
  photoUri?: string;
};

export type JourneyWrite = {
  title: string;
  body: string;
  tag: JourneyMomentRead['tag'];
  date_iso: string;
};

export function mapJourneyMoment(row: JourneyMomentRead): MappedJourneyMoment {
  return {
    id: String(row.id),
    title: row.title,
    body: row.body ?? '',
    tag: row.tag,
    dateISO: row.date_iso,
    author: row.author_name ?? '',
    photoUri: mediaUrl(row.photo_url) ?? undefined,
  };
}

function journeyPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/journey`;
}

export function listJourney(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', journeyPath(childId), { schema: journeyListSchema, signal });
}

export function createJourneyMoment(childId: number, body: JourneyWrite, signal?: AbortSignal) {
  return apiFetch('POST', journeyPath(childId), { body, schema: journeyMomentSchema, signal });
}

export function patchJourneyMoment(
  childId: number,
  momentId: string | number,
  body: Partial<JourneyWrite>,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${journeyPath(childId)}/${careItemId(momentId)}`, {
    body,
    schema: journeyMomentSchema,
    signal,
  });
}

export function deleteJourneyMoment(childId: number, momentId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${journeyPath(childId)}/${careItemId(momentId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}

export async function uploadJourneyPhoto(
  childId: number,
  momentId: string | number,
  uri: string,
  mime = 'image/jpeg',
  signal?: AbortSignal,
) {
  const form = new FormData();
  const name = mime.includes('png') ? 'photo.png' : mime.includes('webp') ? 'photo.webp' : 'photo.jpg';
  await appendLocalFile(form, 'photo_file', uri, name, mime);
  return apiFetch('POST', `${journeyPath(childId)}/${careItemId(momentId)}/photo`, {
    form,
    schema: journeyMomentSchema,
    signal,
  });
}

export function deleteJourneyPhoto(childId: number, momentId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${journeyPath(childId)}/${careItemId(momentId)}/photo`, {
    schema: journeyMomentSchema,
    signal,
  });
}
