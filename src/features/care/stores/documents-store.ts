import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  createDocument,
  deleteDocument,
  listDocuments,
  mapDocument,
  patchDocument,
} from '@/api/endpoints/care-documents';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { readRecord, writeRecord } from '@/features/care/lib/device-record';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/providers/session-provider';
import { mediaUrl } from '@/utils/media';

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
  localUri?: string;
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

type OfflineEntry = string | boolean;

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

function docsDirectory(): Directory {
  const dir = new Directory(Paths.document, 'll-docs');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function extensionFor(uri: string, kind: DocKind): string {
  const clean = uri.split(/[?#]/)[0] ?? '';
  const match = /\.(pdf|png|webp|jpeg|jpg)$/i.exec(clean);
  if (match?.[1]) return match[1].toLowerCase();
  return kind === 'pdf' ? 'pdf' : 'jpg';
}

async function cacheOfflineFile(
  childId: number,
  docId: string,
  sourceUri: string | undefined,
  kind: DocKind,
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const uri = sourceUri?.trim() ?? '';
  if (!uri) return null;
  const dir = docsDirectory();
  const dest = new File(dir, `${childId}-${docId}.${extensionFor(uri, kind)}`);
  if (/^https?:\/\//i.test(uri)) {
    const downloaded = await File.downloadFileAsync(uri, dest, { idempotent: true });
    return downloaded.uri;
  }
  if (uri.startsWith('file://')) {
    const src = new File(uri);
    if (!src.exists) return null;
    if (src.uri === dest.uri) return dest.uri;
    if (dest.exists) dest.delete();
    src.copy(dest);
    return dest.uri;
  }
  return null;
}

function deleteOfflineFile(entry: OfflineEntry | undefined): void {
  if (Platform.OS === 'web' || typeof entry !== 'string' || !entry) return;
  try {
    const file = new File(entry);
    if (file.exists) file.delete();
  } catch {
    // Ignore cleanup errors for already-removed files.
  }
}

function resolveLocalUri(entry: OfflineEntry | undefined): string | undefined {
  if (Platform.OS === 'web' || typeof entry !== 'string' || !entry) return undefined;
  try {
    const file = new File(entry);
    return file.exists ? file.uri : undefined;
  } catch {
    return undefined;
  }
}

async function readOfflineFlags(childId: number): Promise<Record<string, OfflineEntry>> {
  return (await readDeviceJson<Record<string, OfflineEntry>>(offlineKey(childId))) ?? {};
}

async function writeOfflineFlags(childId: number, flags: Record<string, OfflineEntry>): Promise<void> {
  await writeDeviceJson(offlineKey(childId), flags);
}

async function cacheDocuments(record: DocumentsRecord): Promise<DocumentsRecord> {
  memory.set(record.childId, record);
  await writeRecord(storageKey(record.childId), record);
  return record;
}

async function readCachedDocuments(childId: number): Promise<DocumentsRecord | null> {
  const flags = await readOfflineFlags(childId);
  const hydrate = (record: DocumentsRecord): DocumentsRecord => ({
    ...record,
    documents: record.documents.map((doc) => {
      const entry = flags[doc.id];
      const localUri = resolveLocalUri(entry);
      const offline = Platform.OS === 'web' ? Boolean(entry) : Boolean(localUri);
      return { ...doc, localUri, offline };
    }),
  });
  const cached = memory.get(childId);
  if (cached?.childId === childId) return hydrate(cached);
  const stored = await readRecord<DocumentsRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    const next = hydrate(stored);
    memory.set(childId, next);
    return next;
  }
  return null;
}

async function fromServer(childId: number, rows: Parameters<typeof mapDocument>[0][]): Promise<DocumentsRecord> {
  const flags = await readOfflineFlags(childId);
  return {
    childId,
    documents: rows.map((row) => {
      const entry = flags[String(row.id)];
      const localUri = resolveLocalUri(entry);
      const offline = Platform.OS === 'web' ? Boolean(entry) : Boolean(localUri);
      return { ...mapDocument(row, offline), localUri };
    }),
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
  const docId = String(created.id);
  if (draft.offline) {
    const flags = await readOfflineFlags(childId);
    if (Platform.OS === 'web') {
      flags[docId] = true;
      await writeOfflineFlags(childId, flags);
    } else {
      try {
        const sourceUri = draft.uri || mediaUrl(created.file_url) || undefined;
        const localUri = await cacheOfflineFile(childId, docId, sourceUri, draft.kind);
        if (localUri) {
          flags[docId] = localUri;
          await writeOfflineFlags(childId, flags);
        }
      } catch {
        // Document is uploaded; parent can retry saving offline from the detail screen.
      }
    }
  }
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
  const metadataChanged = title !== current.title || category !== current.category || source !== current.source;
  if (metadataChanged) {
    await patchDocument(childId, id, { title, category, source });
  }
  let nextLocalUri = current.localUri;
  if (offline !== current.offline) {
    const flags = await readOfflineFlags(childId);
    if (offline) {
      if (Platform.OS === 'web') {
        flags[id] = true;
      } else {
        const localUri = await cacheOfflineFile(childId, id, current.uri, current.kind);
        if (!localUri) {
          throw new Error('Could not download this file to your phone right now.');
        }
        flags[id] = localUri;
        nextLocalUri = localUri;
      }
    } else {
      deleteOfflineFile(flags[id]);
      delete flags[id];
      nextLocalUri = undefined;
    }
    await writeOfflineFlags(childId, flags);
  }
  try {
    const next = await refreshDocuments(childId);
    return cacheDocuments({
      ...next,
      documents: next.documents.map((doc) => (doc.id === id ? { ...doc, offline, localUri: nextLocalUri } : doc)),
    });
  } catch (error) {
    if (metadataChanged) throw error;
    return cacheDocuments({
      ...record,
      documents: record.documents.map((doc) => (doc.id === id ? { ...doc, offline, localUri: nextLocalUri } : doc)),
    });
  }
}

export async function removeDocument(childId: number, id: string): Promise<DocumentsRecord> {
  await deleteDocument(childId, id);
  const flags = await readOfflineFlags(childId);
  deleteOfflineFile(flags[id]);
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
