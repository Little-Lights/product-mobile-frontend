import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import {
  careAllergySchema,
  careDeletedSchema,
  careItemId,
  carePermissionsSchema,
  mapAllergy,
  mapPermissions,
  type MappedAllergy,
} from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();

export const safeFoodSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  name: z.string(),
  note: omittedString,
  created_at: omittedString,
  updated_at: omittedString,
});

export const mealtimeTipSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  text: z.string(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const mealCheckInSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  date_iso: z.string(),
  feeling: z.enum(['ate_comfortably', 'a_few_bites', 'tricky_today']),
  logged_by_id: z.number().int().nullable().optional(),
  logged_by_name: z.string().optional(),
  saved_at: omittedString,
});

export const foodReadSchema = z.object({
  child_id: z.number().int(),
  safe_foods: z.array(safeFoodSchema),
  mealtime_tips: z.array(mealtimeTipSchema),
  check_ins: z.array(mealCheckInSchema),
  food_allergies: z.array(careAllergySchema),
  permissions: carePermissionsSchema,
});

export type SafeFoodRead = z.infer<typeof safeFoodSchema>;
export type MealtimeTipRead = z.infer<typeof mealtimeTipSchema>;
export type MealCheckInRead = z.infer<typeof mealCheckInSchema>;
export type FoodRead = z.infer<typeof foodReadSchema>;

export type MappedSafeFood = {
  id: string;
  name: string;
  note?: string;
  createdAt: string;
};

export type MappedMealtimeTip = {
  id: string;
  text: string;
  createdAt: string;
};

export type MappedMealCheckIn = {
  id: string;
  dateISO: string;
  feeling: MealCheckInRead['feeling'];
  savedAt: string;
  loggedBy: string;
};

export type MappedFood = {
  childId: number;
  safeFoods: MappedSafeFood[];
  mealtimeTips: MappedMealtimeTip[];
  checkIns: MappedMealCheckIn[];
  foodAllergies: MappedAllergy[];
  permissions: { canEdit: boolean; canLogCheckIn: boolean };
};

export function mapSafeFood(row: SafeFoodRead): MappedSafeFood {
  return {
    id: String(row.id),
    name: row.name,
    note: row.note ?? undefined,
    createdAt: row.created_at ?? '',
  };
}

export function mapMealtimeTip(row: MealtimeTipRead): MappedMealtimeTip {
  return {
    id: String(row.id),
    text: row.text,
    createdAt: row.created_at ?? '',
  };
}

export function mapMealCheckIn(row: MealCheckInRead): MappedMealCheckIn {
  return {
    id: String(row.id),
    dateISO: row.date_iso,
    feeling: row.feeling,
    savedAt: row.saved_at ?? '',
    loggedBy: row.logged_by_name ?? '',
  };
}

export function mapFood(row: FoodRead): MappedFood {
  const permissions = mapPermissions(row.permissions);
  return {
    childId: row.child_id,
    safeFoods: row.safe_foods.map(mapSafeFood),
    mealtimeTips: row.mealtime_tips.map(mapMealtimeTip),
    checkIns: row.check_ins.map(mapMealCheckIn),
    foodAllergies: row.food_allergies.map(mapAllergy),
    permissions: {
      canEdit: permissions.canEdit,
      canLogCheckIn: row.permissions.can_log_check_in ?? permissions.canLogMedicines,
    },
  };
}

export function parseSafeFoodPayload(raw: unknown): MappedSafeFood | null {
  const parsed = safeFoodSchema.safeParse(raw);
  return parsed.success ? mapSafeFood(parsed.data) : null;
}

function foodPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/food`;
}

export function getFood(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', foodPath(childId), { schema: foodReadSchema, signal });
}

export function createSafeFood(childId: number, body: { name: string; note?: string }, signal?: AbortSignal) {
  return apiFetch('POST', `${foodPath(childId)}/safe-foods`, { body, schema: safeFoodSchema, signal });
}

export function patchSafeFood(
  childId: number,
  itemId: string | number,
  body: { name?: string; note?: string | null },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${foodPath(childId)}/safe-foods/${careItemId(itemId)}`, {
    body,
    schema: safeFoodSchema,
    signal,
  });
}

export function deleteSafeFood(childId: number, itemId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${foodPath(childId)}/safe-foods/${careItemId(itemId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}

export function createMealtimeTip(childId: number, body: { text: string }, signal?: AbortSignal) {
  return apiFetch('POST', `${foodPath(childId)}/tips`, { body, schema: mealtimeTipSchema, signal });
}

export function patchMealtimeTip(childId: number, tipId: string | number, body: { text?: string }, signal?: AbortSignal) {
  return apiFetch('PATCH', `${foodPath(childId)}/tips/${careItemId(tipId)}`, {
    body,
    schema: mealtimeTipSchema,
    signal,
  });
}

export function deleteMealtimeTip(childId: number, tipId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${foodPath(childId)}/tips/${careItemId(tipId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}

export function putMealCheckIn(
  childId: number,
  dateIso: string,
  body: { feeling: MealCheckInRead['feeling'] },
  signal?: AbortSignal,
) {
  return apiFetch('PUT', `${foodPath(childId)}/check-ins/${encodeURIComponent(dateIso)}`, {
    body,
    schema: mealCheckInSchema,
    signal,
  });
}
