import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import { seizurePlanSchema, type SeizurePlanRead } from '@/api/schemas';

export type SeizurePlanWrite = {
  banner_title: string;
  banner_body: string;
  looks_like: string[];
  steps: { title: string; detail: string }[];
  medicine_location: string;
  rescue_medicine_id: number | null;
};

function seizurePath(childId: number): string {
  return ROUTES.care.seizurePlan.path.replace('{child_id}', pathId(childId));
}

export function getSeizurePlan(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', seizurePath(childId), { schema: seizurePlanSchema, signal });
}

export function putSeizurePlan(childId: number, body: SeizurePlanWrite, signal?: AbortSignal) {
  return apiFetch('PUT', seizurePath(childId), { body, schema: seizurePlanSchema, signal });
}

export type { SeizurePlanRead };
