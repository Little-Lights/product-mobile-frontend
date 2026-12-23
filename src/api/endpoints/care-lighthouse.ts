import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { messageSchema } from '@/api/schemas';

const omittedString = z.string().nullable().optional();

export const carePermissionsSchema = z.object({
  can_edit: z.boolean(),
  can_log_medicines: z.boolean().optional(),
  can_log_check_in: z.boolean().optional(),
});

export const careAllergySchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  name: z.string(),
  severity: z.string(),
  note: omittedString,
  is_food_allergy: z.boolean(),
  is_medicine_allergy: z.boolean(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const careStepSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  step_order: z.number().int().optional(),
  text: z.string(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const careContactSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  name: z.string(),
  role: z.string(),
  phone: z.string(),
  clinic: omittedString,
  sort_order: z.number().int().optional(),
  created_at: omittedString,
  updated_at: omittedString,
});

const loveItemSchema = z.object({
  id: z.string().optional(),
  label: z.string(),
});

const careRowSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  detail: z.string().optional(),
});

const talkRowSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  detail: z.string().optional(),
  art: z.enum(['words', 'pictures', 'sentences', 'speech']).optional(),
});

const phraseRowSchema = z.object({
  id: z.string().optional(),
  phrase: z.string(),
  meaning: z.string().optional(),
});

export const lighthouseReadSchema = z.object({
  child_id: z.number().int(),
  bio: z.string(),
  things_loved: z.array(loveItemSchema),
  sensory_and_comfort: z.array(careRowSchema),
  daily_care_and_aids: z.array(careRowSchema),
  communication: z.array(talkRowSchema),
  phrases: z.array(phraseRowSchema),
  talk_guidance: z.string(),
  allergies: z.array(careAllergySchema),
  emergency_steps: z.array(careStepSchema),
  gp: z.object({
    name: z.string(),
    phone: z.string(),
  }),
  emergency_contacts: z.array(careContactSchema),
  updated_at: omittedString,
  updated_by: z.string(),
  permissions: carePermissionsSchema,
});

export const emergencyStepsReadSchema = z.object({
  child_id: z.number().int(),
  emergency_steps: z.array(careStepSchema),
});

export const careDeletedSchema = messageSchema.extend({
  id: z.number().int().optional(),
});

export type CareAllergyRead = z.infer<typeof careAllergySchema>;
export type CareStepRead = z.infer<typeof careStepSchema>;
export type CareContactRead = z.infer<typeof careContactSchema>;
export type LighthouseRead = z.infer<typeof lighthouseReadSchema>;
export type CarePermissionsRead = z.infer<typeof carePermissionsSchema>;

export type CarePermissions = {
  canEdit: boolean;
  canLogMedicines: boolean;
};

export type MappedAllergy = {
  id: string;
  name: string;
  severity: string;
  note: string;
  isFoodAllergy: boolean;
  isMedicineAllergy: boolean;
};

export type MappedLoveItem = { id: string; label: string };
export type MappedCareRow = { id: string; title: string; detail: string };
export type MappedTalkRow = {
  id: string;
  title: string;
  detail: string;
  art: 'words' | 'pictures' | 'sentences' | 'speech';
};
export type MappedPhraseRow = { id: string; phrase: string; meaning: string };
export type MappedStep = { id: string; text: string };
export type MappedContact = { id: string; name: string; role: string; phone: string; clinic?: string };

export type MappedLighthouse = {
  childId: number;
  bio: string;
  thingsLoved: MappedLoveItem[];
  sensoryAndComfort: MappedCareRow[];
  dailyCareAndAids: MappedCareRow[];
  communication: MappedTalkRow[];
  phrases: MappedPhraseRow[];
  talkGuidance: string;
  allergies: MappedAllergy[];
  emergencySteps: MappedStep[];
  gp: { name: string; phone: string };
  emergencyContacts: MappedContact[];
  updatedAt: string;
  updatedBy: string;
  permissions: CarePermissions;
};

export type LighthousePatchBody = {
  bio?: string;
  things_loved?: { id?: string; label: string }[];
  sensory_and_comfort?: { id?: string; title: string; detail: string }[];
  daily_care_and_aids?: { id?: string; title: string; detail: string }[];
  communication?: { id?: string; title: string; detail: string; art: MappedTalkRow['art'] }[];
  phrases?: { id?: string; phrase: string; meaning: string }[];
  talk_guidance?: string;
  gp_name?: string;
  gp_phone?: string;
  expected_updated_at?: string;
};

export type AllergyWriteBody = {
  name: string;
  severity: string;
  note?: string;
  is_food_allergy?: boolean;
  is_medicine_allergy?: boolean;
};

export type ContactWriteBody = {
  name: string;
  role: string;
  phone: string;
  clinic?: string | null;
  sort_order?: number;
};

export function careItemId(id: string | number): string {
  const numeric = typeof id === 'number' ? id : Number(id);
  return pathId(numeric);
}

export function isServerId(id: string): boolean {
  return /^\d+$/.test(id);
}

export function mapPermissions(row: CarePermissionsRead): CarePermissions {
  return {
    canEdit: row.can_edit,
    canLogMedicines: row.can_log_medicines ?? row.can_log_check_in ?? false,
  };
}

export function mapAllergy(row: CareAllergyRead): MappedAllergy {
  return {
    id: String(row.id),
    name: row.name,
    severity: row.severity,
    note: row.note ?? '',
    isFoodAllergy: row.is_food_allergy,
    isMedicineAllergy: row.is_medicine_allergy,
  };
}

export function mapStep(row: CareStepRead): MappedStep {
  return { id: String(row.id), text: row.text };
}

export function mapContact(row: CareContactRead): MappedContact {
  return { id: String(row.id), name: row.name, role: row.role, phone: row.phone, clinic: row.clinic ?? undefined };
}

export function mapLighthouse(row: LighthouseRead): MappedLighthouse {
  return {
    childId: row.child_id,
    bio: row.bio,
    thingsLoved: row.things_loved.map((item, index) => ({
      id: item.id || `love-${index + 1}`,
      label: item.label,
    })),
    sensoryAndComfort: row.sensory_and_comfort.map((item, index) => ({
      id: item.id || `sensory-${index + 1}`,
      title: item.title,
      detail: item.detail ?? '',
    })),
    dailyCareAndAids: row.daily_care_and_aids.map((item, index) => ({
      id: item.id || `aid-${index + 1}`,
      title: item.title,
      detail: item.detail ?? '',
    })),
    communication: row.communication.map((item, index) => ({
      id: item.id || `talk-${index + 1}`,
      title: item.title,
      detail: item.detail ?? '',
      art: item.art ?? 'words',
    })),
    phrases: row.phrases.map((item, index) => ({
      id: item.id || `phrase-${index + 1}`,
      phrase: item.phrase,
      meaning: item.meaning ?? '',
    })),
    talkGuidance: row.talk_guidance,
    allergies: row.allergies.map(mapAllergy),
    emergencySteps: row.emergency_steps.map(mapStep),
    gp: { name: row.gp.name, phone: row.gp.phone },
    emergencyContacts: row.emergency_contacts.map(mapContact),
    updatedAt: row.updated_at ?? '',
    updatedBy: row.updated_by,
    permissions: mapPermissions(row.permissions),
  };
}

export function parseLighthousePayload(raw: unknown): MappedLighthouse | null {
  const parsed = lighthouseReadSchema.safeParse(raw);
  return parsed.success ? mapLighthouse(parsed.data) : null;
}

export function parseAllergyPayload(raw: unknown): MappedAllergy | null {
  const parsed = careAllergySchema.safeParse(raw);
  return parsed.success ? mapAllergy(parsed.data) : null;
}

function lighthousePath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/lighthouse`;
}

export function getLighthouse(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', lighthousePath(childId), { schema: lighthouseReadSchema, signal });
}

export function patchLighthouse(childId: number, body: LighthousePatchBody, signal?: AbortSignal) {
  return apiFetch('PATCH', lighthousePath(childId), { body, schema: lighthouseReadSchema, signal });
}

export function createAllergy(childId: number, body: AllergyWriteBody, signal?: AbortSignal) {
  return apiFetch('POST', `/api/care/children/${pathId(childId)}/allergies`, {
    body,
    schema: careAllergySchema,
    signal,
  });
}

export function patchAllergy(childId: number, allergyId: string | number, body: Partial<AllergyWriteBody>, signal?: AbortSignal) {
  return apiFetch('PATCH', `/api/care/children/${pathId(childId)}/allergies/${careItemId(allergyId)}`, {
    body,
    schema: careAllergySchema,
    signal,
  });
}

export function deleteAllergy(childId: number, allergyId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/care/children/${pathId(childId)}/allergies/${careItemId(allergyId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}

export function putEmergencySteps(childId: number, steps: { text: string }[], signal?: AbortSignal) {
  return apiFetch('PUT', `/api/care/children/${pathId(childId)}/emergency-steps`, {
    body: { steps },
    schema: emergencyStepsReadSchema,
    signal,
  });
}

export function createContact(childId: number, body: ContactWriteBody, signal?: AbortSignal) {
  return apiFetch('POST', `/api/care/children/${pathId(childId)}/contacts`, {
    body,
    schema: careContactSchema,
    signal,
  });
}

export function patchContact(
  childId: number,
  contactId: string | number,
  body: Partial<ContactWriteBody>,
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `/api/care/children/${pathId(childId)}/contacts/${careItemId(contactId)}`, {
    body,
    schema: careContactSchema,
    signal,
  });
}

export function deleteContact(childId: number, contactId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/care/children/${pathId(childId)}/contacts/${careItemId(contactId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}
