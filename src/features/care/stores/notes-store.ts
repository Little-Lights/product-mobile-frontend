import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createCareNote,
  deleteCareNote,
  listCareNotes,
  mapCareNote,
  patchCareNote,
} from '@/api/endpoints/care-notes';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { readRecord, whenLabel, writeRecord } from '@/features/care/lib/device-record';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export const NOTE_TAGS = ['School', 'Therapy', 'Home', 'Food'] as const;
export type NoteTag = (typeof NOTE_TAGS)[number];
export type NoteVisibility = 'parents' | 'parents_therapist';

export type CareNote = {
  id: string;
  title: string;
  body: string;
  tag: NoteTag;
  visibility: NoteVisibility;
  author: string;
  createdAt: string;
};

export type CareNotesRecord = {
  childId: number;
  notes: CareNote[];
  forbidden?: boolean;
  canEdit?: boolean;
};

const memory = new Map<number, CareNotesRecord>();

function storageKey(childId: number): string {
  return `ll.care-notes.${childId}`;
}

function emptyNotes(childId: number, forbidden = false): CareNotesRecord {
  return { childId, notes: [], forbidden, canEdit: !forbidden };
}

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

async function cacheNotes(record: CareNotesRecord): Promise<CareNotesRecord> {
  memory.set(record.childId, record);
  await writeRecord(storageKey(record.childId), record);
  return record;
}

async function readCachedNotes(childId: number): Promise<CareNotesRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readRecord<CareNotesRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

function fromList(childId: number, notes: Parameters<typeof mapCareNote>[0][], canEdit: boolean): CareNotesRecord {
  return {
    childId,
    notes: notes.map(mapCareNote),
    forbidden: false,
    canEdit,
  };
}

async function refreshNotes(childId: number): Promise<CareNotesRecord> {
  const list = await listCareNotes(childId);
  return cacheNotes(fromList(childId, list.notes, list.permissions.can_edit));
}

export function peekCareNotes(childId: number): CareNotesRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadCareNotes(child: ChildRead, signal?: AbortSignal): Promise<CareNotesRecord> {
  try {
    const list = await listCareNotes(child.id, undefined, signal);
    return cacheNotes(fromList(child.id, list.notes, list.permissions.can_edit));
  } catch (error) {
    if (isForbidden(error)) return cacheNotes(emptyNotes(child.id, true));
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedNotes(child.id)) ?? emptyNotes(child.id);
  }
}

export async function saveCareNotes(record: CareNotesRecord): Promise<CareNotesRecord> {
  return cacheNotes(record);
}

function requireRecord(childId: number): CareNotesRecord {
  return memory.get(childId) ?? emptyNotes(childId);
}

export function visibilityLabel(visibility: NoteVisibility): string {
  return visibility === 'parents_therapist' ? 'Parents & Therapist' : 'Parents only';
}

export function noteSubtitle(note: CareNote): string {
  return `${whenLabel(note.createdAt)} · ${note.author} · ${note.tag} · ${visibilityLabel(note.visibility)}`;
}

export function notesTileSubtitle(record: CareNotesRecord | null | undefined): string {
  const count = record?.notes.length ?? 0;
  return count ? `${count} private notes` : 'Private family & therapy';
}

export async function addCareNote(
  childId: number,
  input: { title: string; body: string; tag: NoteTag; visibility: NoteVisibility },
  _author: string,
): Promise<CareNotesRecord> {
  const title = input.title.trim();
  if (!title) return requireRecord(childId);
  await createCareNote(childId, {
    title,
    body: input.body.trim(),
    tag: input.tag,
    visibility: input.visibility,
  });
  return refreshNotes(childId);
}

export async function updateCareNote(
  childId: number,
  id: string,
  patch: Partial<Pick<CareNote, 'title' | 'body' | 'tag' | 'visibility'>>,
): Promise<CareNotesRecord> {
  await patchCareNote(childId, id, {
    title: patch.title?.trim(),
    body: patch.body !== undefined ? patch.body.trim() : undefined,
    tag: patch.tag,
    visibility: patch.visibility,
  });
  return refreshNotes(childId);
}

export async function removeCareNote(childId: number, id: string): Promise<CareNotesRecord> {
  await deleteCareNote(childId, id);
  return refreshNotes(childId);
}

export function useCareNotes() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.careNotes(childId),
    queryFn: ({ signal }) => loadCareNotes(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveCareNotes() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveCareNotes,
    onSuccess: (record) => {
      client.setQueryData(keys.careNotes(record.childId), record);
    },
  });
}

export function useCareNotesCache() {
  const client = useQueryClient();
  return (record: CareNotesRecord) => {
    client.setQueryData(keys.careNotes(record.childId), record);
  };
}
