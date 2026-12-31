import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { careDeletedSchema, careItemId, carePermissionsSchema } from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();
const omittedInt = z.number().int().nullable().optional();

export const observationKindSchema = z.enum(['daily', 'weekly']);
export const observationMoodSchema = z.enum(['Calm', 'Happy', 'Uneasy', 'Upset', 'Overwhelmed']);
export const observationSleepSchema = z.enum(['Slept well', 'Restless', 'Woke often', 'Hard to settle']);
export const observationCommunicationSchema = z.enum([
  'Words',
  'Signs or gestures',
  'Pictures',
  'Needed lots of help',
  'Quieter than usual',
]);
export const observationMealsSchema = z.enum(['Ate well', 'Ate some', 'Refused most', 'Needed help']);
export const observationBehaviourSchema = z.enum(['Settled', 'Needed extra support', 'Distressed', 'Hard to redirect']);

export const observationSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  kind: observationKindSchema,
  period_start: z.string(),
  mood: observationMoodSchema.nullable().optional(),
  sleep: observationSleepSchema.nullable().optional(),
  communication: observationCommunicationSchema.nullable().optional(),
  meals: observationMealsSchema.nullable().optional(),
  behaviour: observationBehaviourSchema.nullable().optional(),
  note: z.string().optional(),
  author_id: omittedInt,
  author_name: z.string().optional(),
  created_at: omittedString,
  updated_at: omittedString,
  permissions: carePermissionsSchema.optional(),
});

export const observationListSchema = z.object({
  child_id: z.number().int(),
  observations: z.array(observationSchema),
  permissions: carePermissionsSchema,
});

export type ObservationKind = z.infer<typeof observationKindSchema>;
export type ObservationMood = z.infer<typeof observationMoodSchema>;
export type ObservationSleep = z.infer<typeof observationSleepSchema>;
export type ObservationCommunication = z.infer<typeof observationCommunicationSchema>;
export type ObservationMeals = z.infer<typeof observationMealsSchema>;
export type ObservationBehaviour = z.infer<typeof observationBehaviourSchema>;
export type ObservationRead = z.infer<typeof observationSchema>;
export type ObservationList = z.infer<typeof observationListSchema>;

export type ObservationWrite = {
  kind: ObservationKind;
  period_start?: string;
  mood: ObservationMood | null;
  sleep: ObservationSleep | null;
  communication: ObservationCommunication | null;
  meals: ObservationMeals | null;
  behaviour: ObservationBehaviour | null;
  note: string;
};

export type ObservationPatch = Partial<Omit<ObservationWrite, 'kind' | 'period_start'>>;

export type MappedObservation = {
  id: string;
  kind: ObservationKind;
  periodStart: string;
  mood: ObservationMood | null;
  sleep: ObservationSleep | null;
  communication: ObservationCommunication | null;
  meals: ObservationMeals | null;
  behaviour: ObservationBehaviour | null;
  note: string;
  author: string;
};

export function mapObservation(row: ObservationRead): MappedObservation {
  return {
    id: String(row.id),
    kind: row.kind,
    periodStart: row.period_start,
    mood: row.mood ?? null,
    sleep: row.sleep ?? null,
    communication: row.communication ?? null,
    meals: row.meals ?? null,
    behaviour: row.behaviour ?? null,
    note: row.note ?? '',
    author: row.author_name ?? '',
  };
}

function observationsPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/observations`;
}

export function listObservations(childId: number, kind?: ObservationKind, signal?: AbortSignal) {
  return apiFetch('GET', observationsPath(childId), {
    query: kind ? { kind } : undefined,
    schema: observationListSchema,
    signal,
  });
}

export function getObservation(childId: number, observationId: string | number, signal?: AbortSignal) {
  return apiFetch('GET', `${observationsPath(childId)}/${careItemId(observationId)}`, {
    schema: observationSchema,
    signal,
  });
}

export function createObservation(childId: number, body: ObservationWrite, signal?: AbortSignal) {
  return apiFetch('POST', observationsPath(childId), { body, schema: observationSchema, signal });
}

export function patchObservation(
  childId: number,
  observationId: string | number,
  body: ObservationPatch,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${observationsPath(childId)}/${careItemId(observationId)}`, {
    body,
    schema: observationSchema,
    signal,
  });
}

export function deleteObservation(childId: number, observationId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${observationsPath(childId)}/${careItemId(observationId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}
