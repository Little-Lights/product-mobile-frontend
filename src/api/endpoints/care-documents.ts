import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { pathId } from '@/api/ids';
import { careDeletedSchema, careItemId } from '@/api/endpoints/care-lighthouse';
import { mediaUrl } from '@/utils/media';

const omittedString = z.string().nullable().optional();
const omittedInt = z.number().int().nullable().optional();

export const careDocumentSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  title: z.string(),
  category: z.enum(['School', 'Therapy', 'Medical', 'Letters']),
  source: omittedString,
  kind: z.enum(['pdf', 'photo']),
  file_url: omittedString,
  size_bytes: z.number().int().optional(),
  page_count: omittedInt,
  added_by_id: omittedInt,
  added_by_name: z.string().optional(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const careDocumentListSchema = z.object({
  child_id: z.number().int(),
  documents: z.array(careDocumentSchema),
});

export type CareDocumentRead = z.infer<typeof careDocumentSchema>;
export type CareDocumentList = z.infer<typeof careDocumentListSchema>;

export type MappedDocument = {
  id: string;
  title: string;
  category: CareDocumentRead['category'];
  source: string;
  addedAt: string;
  addedBy: string;
  sizeBytes: number;
  offline: boolean;
  kind: CareDocumentRead['kind'];
  uri?: string;
  pageCount?: number;
};

export type DocumentWrite = {
  title: string;
  category: CareDocumentRead['category'];
  source: string;
  kind: CareDocumentRead['kind'];
  uri?: string;
  fileName?: string;
  mime?: string;
};

export function mapDocument(row: CareDocumentRead, offline = false): MappedDocument {
  return {
    id: String(row.id),
    title: row.title,
    category: row.category,
    source: row.source ?? '',
    addedAt: row.created_at ?? '',
    addedBy: row.added_by_name ?? '',
    sizeBytes: row.size_bytes ?? 0,
    offline,
    kind: row.kind,
    uri: mediaUrl(row.file_url) ?? undefined,
    pageCount: row.page_count ?? undefined,
  };
}

function documentsPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/documents`;
}

export function listDocuments(
  childId: number,
  opts?: { category?: string; q?: string },
  signal?: AbortSignal,
) {
  const query: Record<string, string> = {};
  if (opts?.category) query.category = opts.category;
  if (opts?.q) query.q = opts.q;
  return apiFetch('GET', documentsPath(childId), {
    query: Object.keys(query).length ? query : undefined,
    schema: careDocumentListSchema,
    signal,
  });
}

export function getDocument(childId: number, docId: string | number, signal?: AbortSignal) {
  return apiFetch('GET', `${documentsPath(childId)}/${careItemId(docId)}`, {
    schema: careDocumentSchema,
    signal,
  });
}

export async function createDocument(childId: number, draft: DocumentWrite, signal?: AbortSignal) {
  const form = new FormData();
  form.append('title', draft.title);
  form.append('category', draft.category);
  form.append('source', draft.source);
  form.append('kind', draft.kind);
  if (draft.uri) {
    const mime = draft.mime ?? (draft.kind === 'pdf' ? 'application/pdf' : 'image/jpeg');
    const fileName =
      draft.fileName ??
      (draft.kind === 'pdf' ? 'document.pdf' : mime.includes('png') ? 'photo.png' : mime.includes('webp') ? 'photo.webp' : 'photo.jpg');
    await appendLocalFile(form, 'file', draft.uri, fileName, mime);
  }
  return apiFetch('POST', documentsPath(childId), { form, schema: careDocumentSchema, signal });
}

export function patchDocument(
  childId: number,
  docId: string | number,
  body: { title?: string; category?: CareDocumentRead['category']; source?: string },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${documentsPath(childId)}/${careItemId(docId)}`, {
    body,
    schema: careDocumentSchema,
    signal,
  });
}

export function deleteDocument(childId: number, docId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${documentsPath(childId)}/${careItemId(docId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}
