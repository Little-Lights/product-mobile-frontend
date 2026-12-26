import { z } from 'zod';
import { apiFetch } from '@/api/client';
import { appendLocalFile } from '@/api/form-file';
import { pathId } from '@/api/ids';
import {
  dayItemListSchema,
  dayItemSchema,
  daySchema,
  historySchema,
  occurrenceSchema,
  routineListSchema,
  routineSchema,
  routineStepSchema,
  summarySchema,
  weekSchema,
  type DayItem,
} from '@/api/schemas';

export type OccurrenceBody = {
  child_id: number;
  day_item_id: number;
  on_date: string;
  state: 'DONE' | 'SKIPPED';
  help?: 'HIMSELF' | 'LITTLE_HELP' | 'TOGETHER' | 'NOT_TODAY';
  note?: string | null;
  win?: boolean;
};

export function getDay(childId: number, tz: string, on?: string, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/children/${pathId(childId)}/day`, {
    query: on ? { tz, on } : { tz },
    schema: daySchema,
    signal,
  });
}

export function getSummary(childId: number, rangeKind: 'day' | 'week', tz: string, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/children/${pathId(childId)}/summary`, {
    query: { range_kind: rangeKind, tz },
    schema: summarySchema,
    signal,
  });
}

export function getWeek(childId: number, tz: string, start: string, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/children/${pathId(childId)}/week`, {
    query: { tz, start },
    schema: weekSchema,
    signal,
  });
}

export function getDayItem(itemId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/day-items/${pathId(itemId)}`, {
    schema: dayItemSchema,
    signal,
  });
}

export function getItemHistory(itemId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/day-items/${pathId(itemId)}/history`, {
    schema: historySchema,
    signal,
  });
}

export function listRoutines(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/children/${pathId(childId)}`, {
    schema: routineListSchema,
    signal,
  });
}

export type StepWrite = {
  id?: number;
  text: string;
  say?: string | null;
  pic?: string | null;
};

export type RoutineWrite = {
  child_id: number;
  name: string;
  pic?: string | null;
  coins?: number;
  bonus?: number;
  help_level?: string | null;
  steps?: StepWrite[];
};

export type RoutinePatch = {
  name?: string;
  pic?: string | null;
  coins?: number;
  bonus?: number;
  help_level?: string | null;
};

export type DayItemWrite = {
  child_id: number;
  kind: 'ROUTINE' | 'REMINDER' | 'APPOINTMENT';
  title: string;
  icon?: string | null;
  routine_id?: number | null;
  days?: string[];
  on_date?: string | null;
  time_local: string;
  timezone: string;
  remind?: boolean;
  remind_before_min?: number | null;
  location?: string | null;
  with_name?: string | null;
  notes?: string | null;
  who?: number[];
};

export function createRoutine(body: RoutineWrite, signal?: AbortSignal) {
  return apiFetch('POST', '/api/routine', { body, schema: routineSchema, signal });
}

export function createDayItem(body: DayItemWrite, signal?: AbortSignal) {
  return apiFetch('POST', '/api/routine/day-items', { body, schema: dayItemSchema, signal });
}

export function replaceSteps(routineId: number, steps: StepWrite[], signal?: AbortSignal) {
  return apiFetch('PUT', `/api/routine/${pathId(routineId)}/steps`, {
    body: { steps },
    schema: routineSchema,
    signal,
  });
}

export async function uploadStepPhoto(stepId: number, uri: string, mime = 'image/jpeg', signal?: AbortSignal) {
  const form = new FormData();
  const name = mime.includes('png') ? 'photo.png' : mime.includes('webp') ? 'photo.webp' : 'photo.jpg';
  await appendLocalFile(form, 'photo_file', uri, name, mime);
  return apiFetch('POST', `/api/routine/steps/${pathId(stepId)}/photo`, {
    form,
    schema: routineStepSchema,
    signal,
  });
}

export function clearStepPhoto(stepId: number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/routine/steps/${pathId(stepId)}/photo`, {
    schema: routineStepSchema,
    signal,
  });
}

export function patchRoutine(routineId: number, body: RoutinePatch, signal?: AbortSignal) {
  return apiFetch('PATCH', `/api/routine/${pathId(routineId)}`, {
    body,
    schema: routineSchema,
    signal,
  });
}

export function getRoutine(routineId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/${pathId(routineId)}`, {
    schema: routineSchema,
    signal,
  });
}

export function postOccurrence(body: OccurrenceBody, signal?: AbortSignal) {
  return apiFetch('POST', '/api/routine/occurrences', {
    body,
    schema: occurrenceSchema,
    signal,
  });
}

export type DayItemPatch = {
  title?: string;
  paused?: boolean;
  time_local?: string;
  timezone?: string;
  on_date?: string | null;
  days?: string[] | null;
  location?: string | null;
  with_name?: string | null;
  notes?: string | null;
  remind?: boolean;
  remind_before_min?: number | null;
};

export function listDayItems(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/routine/day-items/children/${pathId(childId)}`, {
    schema: dayItemListSchema,
    signal,
  });
}

export function patchDayItem(itemId: number, body: DayItemPatch, signal?: AbortSignal): Promise<DayItem> {
  return apiFetch('PATCH', `/api/routine/day-items/${pathId(itemId)}`, {
    body,
    schema: dayItemSchema,
    signal,
  });
}

const deleteDayItemSchema = z.object({
  detail: z.string().optional(),
  id: z.number().int().optional(),
});

export function deleteDayItem(itemId: number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/routine/day-items/${pathId(itemId)}`, {
    schema: deleteDayItemSchema,
    signal,
  });
}
