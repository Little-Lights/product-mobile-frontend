import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createJourneyMoment,
  deleteJourneyMoment,
  deleteJourneyPhoto,
  listJourney,
  mapJourneyMoment,
  patchJourneyMoment,
  uploadJourneyPhoto,
} from '@/api/endpoints/care-journey';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { localDay, readRecord, writeRecord } from '@/features/care/lib/device-record';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export const JOURNEY_TAGS = ['Milestone', 'From Today', 'School', 'Home', 'Therapy', 'Medical', 'Progress'] as const;
export type JourneyTag = (typeof JOURNEY_TAGS)[number];

export type JourneyMoment = {
  id: string;
  title: string;
  body: string;
  tag: JourneyTag;
  dateISO: string;
  author: string;
  photoUri?: string;
};

export type JourneyRecord = {
  childId: number;
  moments: JourneyMoment[];
  canEdit?: boolean;
};

const memory = new Map<number, JourneyRecord>();

function storageKey(childId: number): string {
  return `ll.journey.${childId}`;
}

function emptyJourney(childId: number): JourneyRecord {
  return { childId, moments: [], canEdit: true };
}

function isLocalPhoto(uri: string | undefined): uri is string {
  return Boolean(uri) && !/^https?:/i.test(uri ?? '');
}

async function cacheJourney(record: JourneyRecord): Promise<JourneyRecord> {
  memory.set(record.childId, record);
  await writeRecord(storageKey(record.childId), record);
  return record;
}

async function readCachedJourney(childId: number): Promise<JourneyRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readRecord<JourneyRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

function fromList(childId: number, moments: Parameters<typeof mapJourneyMoment>[0][], canEdit: boolean): JourneyRecord {
  return {
    childId,
    moments: moments.map(mapJourneyMoment),
    canEdit,
  };
}

async function refreshJourney(childId: number): Promise<JourneyRecord> {
  const list = await listJourney(childId);
  return cacheJourney(fromList(childId, list.moments, list.permissions.can_edit));
}

export function peekJourney(childId: number): JourneyRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadJourney(child: ChildRead, signal?: AbortSignal): Promise<JourneyRecord> {
  try {
    const list = await listJourney(child.id, signal);
    return cacheJourney(fromList(child.id, list.moments, list.permissions.can_edit));
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedJourney(child.id)) ?? emptyJourney(child.id);
  }
}

export async function saveJourney(record: JourneyRecord): Promise<JourneyRecord> {
  return cacheJourney(record);
}

function requireRecord(childId: number): JourneyRecord {
  return memory.get(childId) ?? emptyJourney(childId);
}

export function momentWhen(dateISO: string): string {
  if (dateISO === localDay()) return 'Today';
  const date = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateISO;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function monthHeading(dateISO: string): string {
  const date = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateISO;
  return date.toLocaleDateString('en-GB', { month: 'long' }).toUpperCase();
}

export function journeyGroups(record: JourneyRecord | null | undefined): { heading: string; moments: JourneyMoment[] }[] {
  const sorted = [...(record?.moments ?? [])].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  const groups: { heading: string; moments: JourneyMoment[] }[] = [];
  for (const moment of sorted) {
    const heading = monthHeading(moment.dateISO);
    const last = groups[groups.length - 1];
    if (last?.heading === heading) last.moments.push(moment);
    else groups.push({ heading, moments: [moment] });
  }
  return groups;
}

export function journeyTileSubtitle(record: JourneyRecord | null | undefined): string {
  const count = record?.moments.length ?? 0;
  return count ? `${count} moments & milestones` : 'Moments & milestones';
}

export async function addMoment(
  childId: number,
  input: { title: string; body: string; tag: JourneyTag; dateISO: string; photoUri?: string },
  _author: string,
): Promise<JourneyRecord> {
  const title = input.title.trim();
  if (!title) return requireRecord(childId);
  const created = await createJourneyMoment(childId, {
    title,
    body: input.body.trim(),
    tag: input.tag,
    date_iso: input.dateISO || localDay(),
  });
  if (isLocalPhoto(input.photoUri)) {
    await uploadJourneyPhoto(childId, created.id, input.photoUri);
  }
  return refreshJourney(childId);
}

export async function updateMoment(
  childId: number,
  id: string,
  patch: Partial<Pick<JourneyMoment, 'title' | 'body' | 'tag' | 'dateISO' | 'photoUri'>>,
): Promise<JourneyRecord> {
  const current = requireRecord(childId).moments.find((moment) => moment.id === id);
  const body = {
    title: patch.title?.trim(),
    body: patch.body !== undefined ? patch.body.trim() : undefined,
    tag: patch.tag,
    date_iso: patch.dateISO,
  };
  if (body.title !== undefined || body.body !== undefined || body.tag !== undefined || body.date_iso !== undefined) {
    await patchJourneyMoment(childId, id, body);
  }
  if (patch.photoUri !== undefined) {
    if (isLocalPhoto(patch.photoUri)) {
      await uploadJourneyPhoto(childId, id, patch.photoUri);
    } else if (!patch.photoUri && current?.photoUri) {
      await deleteJourneyPhoto(childId, id);
    }
  }
  return refreshJourney(childId);
}

export async function removeMoment(childId: number, id: string): Promise<JourneyRecord> {
  await deleteJourneyMoment(childId, id);
  return refreshJourney(childId);
}

export function useJourney() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.journey(childId),
    queryFn: ({ signal }) => loadJourney(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveJourney() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveJourney,
    onSuccess: (record) => {
      client.setQueryData(keys.journey(record.childId), record);
    },
  });
}

export function useJourneyCache() {
  const client = useQueryClient();
  return (record: JourneyRecord) => {
    client.setQueryData(keys.journey(record.childId), record);
  };
}
