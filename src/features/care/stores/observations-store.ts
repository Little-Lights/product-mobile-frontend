import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createObservation,
  deleteObservation,
  listObservations,
  mapObservation,
  patchObservation,
  type MappedObservation,
  type ObservationBehaviour,
  type ObservationCommunication,
  type ObservationKind,
  type ObservationMeals,
  type ObservationMood,
  type ObservationPatch,
  type ObservationSleep,
  type ObservationWrite,
} from '@/api/endpoints/care-observations';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { localDay, readRecord, writeRecord } from '@/features/care/lib/device-record';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export const OBSERVATION_MOODS: ObservationMood[] = ['Calm', 'Happy', 'Uneasy', 'Upset', 'Overwhelmed'];
export const OBSERVATION_SLEEPS: ObservationSleep[] = ['Slept well', 'Restless', 'Woke often', 'Hard to settle'];
export const OBSERVATION_COMMUNICATIONS: ObservationCommunication[] = [
  'Words',
  'Signs or gestures',
  'Pictures',
  'Needed lots of help',
  'Quieter than usual',
];
export const OBSERVATION_MEALS: ObservationMeals[] = ['Ate well', 'Ate some', 'Refused most', 'Needed help'];
export const OBSERVATION_BEHAVIOURS: ObservationBehaviour[] = [
  'Settled',
  'Needed extra support',
  'Distressed',
  'Hard to redirect',
];

export type Observation = MappedObservation;

export type ObservationsRecord = {
  childId: number;
  observations: Observation[];
  canEdit?: boolean;
};

const memory = new Map<number, ObservationsRecord>();

function storageKey(childId: number): string {
  return `ll.observations.${childId}`;
}

function emptyObservations(childId: number): ObservationsRecord {
  return { childId, observations: [], canEdit: true };
}

async function cacheObservations(record: ObservationsRecord): Promise<ObservationsRecord> {
  memory.set(record.childId, record);
  await writeRecord(storageKey(record.childId), record);
  return record;
}

async function readCachedObservations(childId: number): Promise<ObservationsRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readRecord<ObservationsRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

function fromList(
  childId: number,
  rows: Parameters<typeof mapObservation>[0][],
  canEdit: boolean,
): ObservationsRecord {
  return {
    childId,
    observations: rows.map(mapObservation),
    canEdit,
  };
}

async function refreshObservations(childId: number): Promise<ObservationsRecord> {
  const list = await listObservations(childId);
  return cacheObservations(fromList(childId, list.observations, list.permissions.can_edit));
}

export function weekMonday(date = new Date()): string {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return localDay(copy);
}

export function currentPeriodStart(kind: ObservationKind): string {
  return kind === 'weekly' ? weekMonday() : localDay();
}

export function observationsOfKind(record: ObservationsRecord | null | undefined, kind: ObservationKind): Observation[] {
  return (record?.observations ?? [])
    .filter((row) => row.kind === kind)
    .sort((a, b) => b.periodStart.localeCompare(a.periodStart));
}

export function observationForPeriod(
  record: ObservationsRecord | null | undefined,
  kind: ObservationKind,
  periodStart = currentPeriodStart(kind),
): Observation | undefined {
  return (record?.observations ?? []).find((row) => row.kind === kind && row.periodStart === periodStart);
}

export function observationPeriodLabel(kind: ObservationKind, periodStart: string): string {
  if (kind === 'daily') {
    if (periodStart === localDay()) return 'Today';
    const date = new Date(`${periodStart}T12:00:00`);
    if (Number.isNaN(date.getTime())) return periodStart;
    return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  const start = new Date(`${periodStart}T12:00:00`);
  if (Number.isNaN(start.getTime())) return periodStart;
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const startLabel = start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const endLabel = end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return periodStart === weekMonday() ? `This week · ${startLabel}–${endLabel}` : `${startLabel}–${endLabel}`;
}

/** The answered check-ins, in form order. Unanswered ones are left out. */
export function observationAnswered(row: Observation): string[] {
  return [row.mood, row.sleep, row.communication, row.meals, row.behaviour].filter(
    (value): value is NonNullable<typeof value> => Boolean(value),
  );
}

/** Short line for a list row: the answered check-ins, or the note if none were answered. */
export function observationSummary(row: Observation, max = 3): string {
  const answered = observationAnswered(row);
  if (answered.length) return answered.slice(0, max).join(' · ');
  const note = row.note.trim();
  if (!note) return 'Logged';
  return note.length > 60 ? note.slice(0, 57).trimEnd() + '…' : note;
}

export function observationsTileSubtitle(record: ObservationsRecord | null | undefined): string {
  const daily = observationForPeriod(record, 'daily');
  const weekly = observationForPeriod(record, 'weekly');
  if (daily && weekly) return 'Today and this week logged';
  if (daily) return 'Today logged';
  if (weekly) return 'This week logged';
  return 'Daily & weekly progress';
}

export async function loadObservations(child: ChildRead, signal?: AbortSignal): Promise<ObservationsRecord> {
  try {
    const list = await listObservations(child.id, undefined, signal);
    return cacheObservations(fromList(child.id, list.observations, list.permissions.can_edit));
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedObservations(child.id)) ?? emptyObservations(child.id);
  }
}

export async function saveObservation(childId: number, input: ObservationWrite, existingId?: string): Promise<ObservationsRecord> {
  if (existingId) {
    const patch: ObservationPatch = {
      mood: input.mood,
      sleep: input.sleep,
      communication: input.communication,
      meals: input.meals,
      behaviour: input.behaviour,
      note: input.note.trim(),
    };
    await patchObservation(childId, existingId, patch);
  } else {
    try {
      await createObservation(childId, { ...input, note: input.note.trim() });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      const current = await refreshObservations(childId);
      const match = observationForPeriod(current, input.kind, input.period_start ?? currentPeriodStart(input.kind));
      if (!match) throw error;
      await patchObservation(childId, match.id, {
        mood: input.mood,
        sleep: input.sleep,
        communication: input.communication,
        meals: input.meals,
        behaviour: input.behaviour,
        note: input.note.trim(),
      });
    }
  }
  return refreshObservations(childId);
}

export async function removeObservation(childId: number, id: string): Promise<ObservationsRecord> {
  await deleteObservation(childId, id);
  return refreshObservations(childId);
}

export function useObservations() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.observations(childId),
    queryFn: ({ signal }) => loadObservations(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useObservationsCache() {
  const client = useQueryClient();
  return (record: ObservationsRecord) => {
    client.setQueryData(keys.observations(record.childId), record);
  };
}

export function useSaveObservation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ childId, input, existingId }: { childId: number; input: ObservationWrite; existingId?: string }) =>
      saveObservation(childId, input, existingId),
    onSuccess: (record) => {
      client.setQueryData(keys.observations(record.childId), record);
    },
  });
}
