import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createDocument,
  deleteDocument,
  listDocuments,
  mapDocument,
  patchDocument,
} from '@/api/endpoints/care-documents';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/care-fallback';
import { readRecord, writeRecord } from '@/features/care/device-record';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/session/SessionProvider';

export const DOC_CATEGORIES = ['School', 'Therapy', 'Medical', 'Letters'] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];
export type DocKind = 'pdf' | 'photo';

export type CareDocument = {
  id: string;
  title: string;
  category: DocCategory;
  source: string;
  addedAt: string;
  addedBy: string;
  sizeBytes: number;
  offline: boolean;
  kind: DocKind;
  uri?: string;
  pageCount?: number;
};

export type DocumentsRecord = {
  childId: number;
  documents: CareDocument[];
};

export type DocumentDraft = {
  title: string;
  category: DocCategory;
  source: string;
  offline: boolean;
  kind: DocKind;
  uri?: string;
  sizeBytes?: number;
  pageCount?: number;
  fileName?: string;
  mime?: string;
};

const memory = new Map<number, DocumentsRecord>();

function storageKey(childId: number): string {
  return `ll.docs.${childId}`;
}

function offlineKey(childId: number): string {
  return `ll.docs.offline.${childId}`;
}

function emptyDocuments(childId: number): DocumentsRecord {
  return { childId, documents: [] };
}

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

async function readOfflineFlags(childId: number): Promise<Record<string, boolean>> {
  return (await readDeviceJson<Record<string, boolean>>(offlineKey(childId))) ?? {};
}

async function writeOfflineFlags(childId: number, flags: Record<string, boolean>): Promise<void> {
  await writeDeviceJson(offlineKey(childId), flags);
}

async function setOfflineFlag(childId: number, docId: string, offline: boolean): Promise<void> {
  const flags = await readOfflineFlags(childId);
  flags[docId] = offline;
  await writeOfflineFlags(childId, flags);
}

async function cacheDocuments(record: DocumentsRecord): Promise<DocumentsRecord> {
  memory.set(record.childId, record);
  await writeRecord(storageKey(record.childId), record);
  return record;
}

async function readCachedDocuments(childId: number): Promise<DocumentsRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readRecord<DocumentsRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

async function fromServer(childId: number, rows: Parameters<typeof mapDocument>[0][]): Promise<DocumentsRecord> {
  const flags = await readOfflineFlags(childId);
  return {
    childId,
    documents: rows.map((row) => mapDocument(row, Boolean(flags[String(row.id)]))),
  };
}

async function refreshDocuments(childId: number): Promise<DocumentsRecord> {
  const list = await listDocuments(childId);
  return cacheDocuments(await fromServer(childId, list.documents));
}

export function peekDocuments(childId: number): DocumentsRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadDocuments(child: ChildRead, signal?: AbortSignal): Promise<DocumentsRecord> {
  try {
    const list = await listDocuments(child.id, undefined, signal);
    return cacheDocuments(await fromServer(child.id, list.documents));
  } catch (error) {
    if (isForbidden(error)) return cacheDocuments(emptyDocuments(child.id));
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedDocuments(child.id)) ?? emptyDocuments(child.id);
  }
}

export async function saveDocuments(record: DocumentsRecord): Promise<DocumentsRecord> {
  return cacheDocuments(record);
}

function requireRecord(childId: number): DocumentsRecord {
  return memory.get(childId) ?? emptyDocuments(childId);
}

export function documentMeta(doc: CareDocument): string {
  const date = new Date(doc.addedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return [doc.category, doc.source, date].filter(Boolean).join(' · ');
}

export function documentsTileSubtitle(record: DocumentsRecord | null | undefined): string {
  const count = record?.documents.length ?? 0;
  if (!count) return 'Files kept for this child';
  const offline = record?.documents.filter((doc) => doc.offline).length ?? 0;
  return `${count} ${count === 1 ? 'file' : 'files'} · ${offline} offline`;
}

export async function addDocument(childId: number, draft: DocumentDraft, _addedBy: string): Promise<DocumentsRecord> {
  const title = draft.title.trim();
  if (!title) return requireRecord(childId);
  const created = await createDocument(childId, {
    title,
    category: draft.category,
    source: draft.source.trim() || (draft.kind === 'photo' ? 'Photo' : 'PDF'),
    kind: draft.kind,
    uri: draft.uri,
    fileName: draft.fileName,
    mime: draft.mime,
  });
  await setOfflineFlag(childId, String(created.id), draft.offline);
  return refreshDocuments(childId);
}

export async function updateDocument(
  childId: number,
  id: string,
  patch: Partial<Pick<CareDocument, 'title' | 'category' | 'offline' | 'source'>>,
): Promise<DocumentsRecord> {
  const record = requireRecord(childId);
  const current = record.documents.find((doc) => doc.id === id);
  if (!current) return record;
  const title = patch.title?.trim() || current.title;
  const category = patch.category ?? current.category;
  const source = patch.source !== undefined ? patch.source : current.source;
  const offline = patch.offline ?? current.offline;
  if (title !== current.title || category !== current.category || source !== current.source) {
    await patchDocument(childId, id, { title, category, source });
  }
  if (offline !== current.offline) await setOfflineFlag(childId, id, offline);
  const next = await refreshDocuments(childId);
  return cacheDocuments({
    ...next,
    documents: next.documents.map((doc) => (doc.id === id ? { ...doc, offline } : doc)),
  });
}

export async function removeDocument(childId: number, id: string): Promise<DocumentsRecord> {
  await deleteDocument(childId, id);
  const flags = await readOfflineFlags(childId);
  delete flags[id];
  await writeOfflineFlags(childId, flags);
  return refreshDocuments(childId);
}

export function findDocument(record: DocumentsRecord | null | undefined, id: string): CareDocument | null {
  return record?.documents.find((doc) => doc.id === id) ?? null;
}

export function useDocuments() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.documents(childId),
    queryFn: ({ signal }) => loadDocuments(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveDocuments() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveDocuments,
    onSuccess: (record) => {
      client.setQueryData(keys.documents(record.childId), record);
    },
  });
}

export function useDocumentsCache() {
  const client = useQueryClient();
  return (record: DocumentsRecord) => {
    client.setQueryData(keys.documents(record.childId), record);
  };
}
