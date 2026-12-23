import { apiFetch } from '@/api/client';
import { careDeletedSchema, careItemId } from '@/api/endpoints/care-lighthouse';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  careConditionSchema,
  medicalHistorySchema,
  medicalHistoryVisitSchema,
  type CareConditionRead,
  type MedicalHistoryRead,
} from '@/api/schemas';

export type ConditionWrite = {
  name: string;
  note?: string;
  kind?: 'condition' | 'sensitivity';
  sort_order?: number;
};

function historyPath(childId: number): string {
  return ROUTES.care.medicalHistory.path.replace('{child_id}', pathId(childId));
}

export function getMedicalHistory(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', historyPath(childId), { schema: medicalHistorySchema, signal });
}

export function createCondition(childId: number, body: ConditionWrite, signal?: AbortSignal) {
  return apiFetch('POST', `${historyPath(childId)}/conditions`, {
    body,
    schema: careConditionSchema,
    signal,
  });
}

export function patchCondition(
  childId: number,
  conditionId: string | number,
  body: Partial<ConditionWrite>,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${historyPath(childId)}/conditions/${careItemId(conditionId)}`, {
    body,
    schema: careConditionSchema,
    signal,
  });
}

export function deleteCondition(childId: number, conditionId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${historyPath(childId)}/conditions/${careItemId(conditionId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}

export function patchVisitOutcome(
  childId: number,
  dayItemId: string | number,
  outcome: string | null,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${historyPath(childId)}/visits/${careItemId(dayItemId)}`, {
    body: { outcome },
    schema: medicalHistoryVisitSchema,
    signal,
  });
}

export type { CareConditionRead, MedicalHistoryRead };
