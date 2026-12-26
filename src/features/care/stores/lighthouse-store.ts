import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import {
  createAllergy,
  createContact,
  deleteAllergy,
  deleteContact,
  getLighthouse,
  isServerId,
  mapLighthouse,
  parseLighthousePayload,
  patchAllergy,
  patchContact,
  patchLighthouse,
  putEmergencySteps,
  type LighthousePatchBody,
  type MappedLighthouse,
} from '@/api/endpoints/care-lighthouse';
import { getChild } from '@/api/endpoints/children';
import { createShare, listShares, mapShare, patchShare, revokeShareLink } from '@/api/endpoints/care-share';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { lighthouseNeedsProfileSeed, withChildProfile } from '@/features/care/lib/lighthouse-profile';
import { wordsFor } from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/providers/session-provider';
import { firstWord } from '@/utils/name';

export type LoveItem = { id: string; label: string };
export type CareRow = { id: string; title: string; detail: string };
export type TalkRow = { id: string; title: string; detail: string; art: 'words' | 'pictures' | 'sentences' | 'speech' };
export type PhraseRow = { id: string; phrase: string; meaning: string };
export type Allergy = {
  id: string;
  name: string;
  severity: string;
  note: string;
  isFoodAllergy: boolean;
  isMedicineAllergy: boolean;
};
export type EmergencyStep = { id: string; text: string };
export type GpInfo = { name: string; phone: string };
export type EmergencyContact = { id: string; name: string; role: string; phone: string; clinic?: string };
export type FoodSummary = { safeFoods: string[]; tip: string };

export type CarePermissions = {
  canEdit: boolean;
  canLogMedicines: boolean;
};

export type LighthouseRecord = {
  childId: number;
  bio: string;
  thingsLoved: LoveItem[];
  sensoryAndComfort: CareRow[];
  dailyCareAndAids: CareRow[];
  communication: TalkRow[];
  phrases: PhraseRow[];
  talkGuidance: string;
  allergies: Allergy[];
  emergencySteps: EmergencyStep[];
  gp: GpInfo;
  emergencyContacts: EmergencyContact[];
  medicinesSummary: string;
  foodSummary: FoodSummary;
  calmSummary: string;
  updatedAt: string;
  updatedBy: string;
  permissions: CarePermissions;
};

export type ShareExpiry = '24h' | '7d' | 'until-revoked';

export type ShareSectionKey =
  | 'about'
  | 'talks'
  | 'medical'
  | 'food'
  | 'calm'
  | 'daily'
  | 'medicines'
  | 'allergies'
  | 'seizure';

export type ShareDraft = {
  childId: number;
  recipient: string;
  expiry: ShareExpiry;
  sections: Record<ShareSectionKey, boolean>;
};

export type ShareRecord = ShareDraft & {
  id: string;
  createdAt: string;
  createdBy: string;
  revoked?: boolean;
  revokedAt?: string;
  expiresLabel?: string;
  activityLabel?: string;
  token?: string;
  url?: string;
};

export const SHARE_SECTIONS: {
  key: ShareSectionKey;
  title: string;
  detail: string;
  jump: string;
  hidden: string;
}[] = [
  { key: 'about', title: 'About him & sensory', detail: 'Loves, noise triggers & comfort item', jump: 'About', hidden: 'About' },
  { key: 'talks', title: 'How he talks', detail: 'Key phrases & best way to communicate', jump: 'Talks', hidden: 'Talks' },
  { key: 'medical', title: 'Medical & allergies', detail: 'EpiPen steps, GP & emergency contacts', jump: 'Medical', hidden: 'Medical' },
  { key: 'food', title: 'Food & meals', detail: 'Safe foods & mealtime tips', jump: 'Food', hidden: 'Food & meals' },
  { key: 'calm', title: 'Calm plan', detail: 'What helps when overwhelmed', jump: 'Calm', hidden: 'Calm plan' },
  { key: 'daily', title: 'Daily care & bedtime', detail: 'Bedtime routine, toilet & blue bag', jump: 'Daily care', hidden: 'Daily care' },
  { key: 'medicines', title: 'Medicines', detail: 'Melatonin & paracetamol schedule', jump: 'Medicines', hidden: 'Medicines' },
  { key: 'allergies', title: 'Allergies', detail: 'Allergies, conditions & notes', jump: 'Allergies', hidden: 'Allergies' },
  { key: 'seizure', title: 'Seizure plan', detail: 'What to do if a seizure starts', jump: 'Seizure', hidden: 'Seizure plan' },
];

export const DEFAULT_SHARE_SECTIONS: Record<ShareSectionKey, boolean> = {
  about: true,
  talks: true,
  medical: true,
  food: true,
  calm: true,
  daily: false,
  medicines: false,
  allergies: true,
  seizure: false,
};

const CHUNK = 1600;
const memory = new Map<number, LighthouseRecord>();
const shareMemory = new Map<number, ShareRecord[]>();
let draftMemory: ShareDraft | null = null;

async function writeChunked(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  const count = Math.max(1, Math.ceil(raw.length / CHUNK));
  await writeDeviceJson(`${key}.n`, count);
  for (let index = 0; index < count; index += 1) {
    await writeDeviceJson(`${key}.${index}`, raw.slice(index * CHUNK, (index + 1) * CHUNK));
  }
}

async function readChunked<T>(key: string): Promise<T | null> {
  const count = await readDeviceJson<number>(`${key}.n`);
  if (!count || count < 1) {
    return readDeviceJson<T>(key);
  }
  let raw = '';
  for (let index = 0; index < count; index += 1) {
    const part = await readDeviceJson<string>(`${key}.${index}`);
    if (typeof part !== 'string') return null;
    raw += part;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function allergyLabel(allergy: Allergy): string {
  return allergy.severity ? `${allergy.name} (${allergy.severity})` : allergy.name;
}

export function allergiesLine(allergies: Allergy[]): string {
  return allergies.map(allergyLabel).join(' · ');
}

export function foodAllergyName(record: LighthouseRecord | null | undefined): string | null {
  const food = record?.allergies.find((row) => row.isFoodAllergy);
  return food?.name ?? null;
}

export function lighthouseTitle(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  return `${wordsFor(child?.pronouns, name).cap} Lighthouse`;
}

export function aboutTabLabel(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  if (words.subject === 'he') return 'About him';
  if (words.subject === 'she') return 'About her';
  if (words.subject === 'they') return 'About them';
  return `About ${name}`;
}

export function talksTabLabel(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  if (words.subject === 'he') return 'How he talks';
  if (words.subject === 'she') return 'How she talks';
  if (words.subject === 'they') return 'How they talk';
  return `How ${name} talks`;
}

export function lovesHeading(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  if (words.subject === 'he') return 'THINGS HE LOVES';
  if (words.subject === 'she') return 'THINGS SHE LOVES';
  if (words.subject === 'they') return 'THINGS THEY LOVE';
  return `THINGS ${name.toUpperCase()} LOVES`;
}

export function talksHeading(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'CHILD';
  return `HOW ${name.toUpperCase()} COMMUNICATES`;
}

export function phrasesHeading(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  if (words.subject === 'he') return 'PHRASES HE USES & WHAT THEY MEAN';
  if (words.subject === 'she') return 'PHRASES SHE USES & WHAT THEY MEAN';
  if (words.subject === 'they') return 'PHRASES THEY USE & WHAT THEY MEAN';
  return `PHRASES ${name.toUpperCase()} USES & WHAT THEY MEAN`;
}

export function talkWithHeading(child: ChildRead | null | undefined): string {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  if (words.subject === 'he') return 'BEST WAY TO TALK WITH HIM';
  if (words.subject === 'she') return 'BEST WAY TO TALK WITH HER';
  if (words.subject === 'they') return 'BEST WAY TO TALK WITH THEM';
  return `BEST WAY TO TALK WITH ${name.toUpperCase()}`;
}

export function ageLine(child: ChildRead | null | undefined): string {
  return typeof child?.age === 'number' ? `${child.age} years old` : '';
}

export function expiryLabel(expiry: ShareExpiry): string {
  if (expiry === '24h') return '24 hours';
  if (expiry === '7d') return '7 days';
  return 'Until revoked';
}

export function expiryPreview(expiry: ShareExpiry): string {
  if (expiry === 'until-revoked') return 'Until revoked';
  return `Expires in ${expiryLabel(expiry)}`;
}

export function updatedLine(record: LighthouseRecord): string {
  const when = new Date(record.updatedAt);
  const time = Number.isNaN(when.getTime())
    ? 'recently'
    : when.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return record.updatedBy.trim() ? `Updated ${time} by ${record.updatedBy}` : `Updated ${time}`;
}

export function selectedCount(sections: Record<ShareSectionKey, boolean>): number {
  return SHARE_SECTIONS.filter((row) => sections[row.key]).length;
}

export function shareSectionTitle(key: ShareSectionKey, child: ChildRead | null | undefined, fallback: string): string {
  if (key === 'about') return `${aboutTabLabel(child)} & sensory`;
  if (key === 'talks') return talksTabLabel(child);
  return fallback;
}

export function sharedSectionLabels(
  sections: Record<ShareSectionKey, boolean>,
  child: ChildRead | null | undefined,
): string[] {
  return SHARE_SECTIONS.filter((row) => sections[row.key]).map((row) => shareSectionTitle(row.key, child, row.title));
}

export function sharedSectionsLine(
  sections: Record<ShareSectionKey, boolean>,
  child: ChildRead | null | undefined,
): string {
  const labels = sharedSectionLabels(sections, child);
  if (!labels.length) return 'Nothing shared';
  return labels.join(' · ');
}

export const PREVIEW_SECTION_ORDER: ShareSectionKey[] = [
  'medical',
  'food',
  'talks',
  'calm',
  'about',
  'daily',
  'medicines',
  'allergies',
  'seizure',
];

export function selectedSections(sections: Record<ShareSectionKey, boolean>) {
  return PREVIEW_SECTION_ORDER.map((key) => SHARE_SECTIONS.find((row) => row.key === key)).filter(
    (row): row is (typeof SHARE_SECTIONS)[number] => Boolean(row && sections[row.key]),
  );
}

export function recipientName(recipient: string): string {
  const trimmed = recipient.trim();
  if (!trimmed) return 'carer';
  const parts = trimmed.split(/[—–-]/);
  return (parts[parts.length - 1] ?? trimmed).trim() || trimmed;
}

function storageKey(childId: number): string {
  return `ll.lighthouse.${childId}`;
}

function shareKey(childId: number): string {
  return `ll.lighthouse.shares.${childId}`;
}

export function emptyLighthouse(childId: number): LighthouseRecord {
  return {
    childId,
    bio: '',
    thingsLoved: [],
    sensoryAndComfort: [],
    dailyCareAndAids: [],
    communication: [],
    phrases: [],
    talkGuidance: '',
    allergies: [],
    emergencySteps: [],
    gp: { name: '', phone: '' },
    emergencyContacts: [],
    medicinesSummary: 'No medicines logged yet',
    foodSummary: { safeFoods: [], tip: '' },
    calmSummary: '',
    updatedAt: '',
    updatedBy: '',
    permissions: { canEdit: true, canLogMedicines: true },
  };
}

function fromMapped(mapped: MappedLighthouse, previous?: LighthouseRecord | null): LighthouseRecord {
  return {
    ...emptyLighthouse(mapped.childId),
    ...mapped,
    medicinesSummary: previous?.medicinesSummary ?? 'No medicines logged yet',
    foodSummary: previous?.foodSummary ?? { safeFoods: [], tip: '' },
    calmSummary: previous?.calmSummary ?? '',
  };
}

async function cacheLighthouse(record: LighthouseRecord): Promise<LighthouseRecord> {
  memory.set(record.childId, record);
  await writeChunked(storageKey(record.childId), record);
  return record;
}

async function readCachedLighthouse(childId: number): Promise<LighthouseRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readChunked<LighthouseRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    const next = { ...emptyLighthouse(childId), ...stored, permissions: stored.permissions ?? emptyLighthouse(childId).permissions };
    memory.set(childId, next);
    return next;
  }
  return null;
}

export async function invalidateAllergyQueries(client: QueryClient, childId: number): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.lighthouse(childId) }),
    client.invalidateQueries({ queryKey: keys.food(childId) }),
    client.invalidateQueries({ queryKey: keys.medicines(childId) }),
  ]);
}

async function profileForLighthouse(child: ChildRead, signal?: AbortSignal): Promise<ChildRead> {
  if (child.loves !== undefined && child.story !== undefined && child.communication !== undefined) return child;
  try {
    return await getChild(child.id, signal);
  } catch {
    return child;
  }
}

async function seedLighthouseFromProfile(
  record: LighthouseRecord,
  child: ChildRead,
  signal?: AbortSignal,
): Promise<LighthouseRecord> {
  const merged = withChildProfile(record, child);
  if (!lighthouseNeedsProfileSeed(record, child) || !record.permissions.canEdit) {
    return cacheLighthouse(merged);
  }
  try {
    await patchLighthouse(
      child.id,
      {
        bio: merged.bio,
        things_loved: merged.thingsLoved,
        communication: merged.communication,
        talk_guidance: merged.talkGuidance,
      },
      signal,
    );
    const mapped = mapLighthouse(await getLighthouse(child.id, signal));
    return cacheLighthouse(withChildProfile(fromMapped(mapped, merged), child));
  } catch {
    return cacheLighthouse(merged);
  }
}

export async function loadLighthouse(child: ChildRead, _updatedBy?: string, signal?: AbortSignal): Promise<LighthouseRecord> {
  const profile = await profileForLighthouse(child, signal);
  try {
    const mapped = mapLighthouse(await getLighthouse(child.id, signal));
    return seedLighthouseFromProfile(fromMapped(mapped, memory.get(child.id)), profile, signal);
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    const cached = (await readCachedLighthouse(child.id)) ?? emptyLighthouse(child.id);
    return withChildProfile(cached, profile);
  }
}

function profilePatch(record: LighthouseRecord, previous: LighthouseRecord | null): LighthousePatchBody | null {
  const body: LighthousePatchBody = {
    bio: record.bio,
    things_loved: record.thingsLoved,
    sensory_and_comfort: record.sensoryAndComfort,
    daily_care_and_aids: record.dailyCareAndAids,
    communication: record.communication,
    phrases: record.phrases,
    talk_guidance: record.talkGuidance,
    gp_name: record.gp.name,
    gp_phone: record.gp.phone,
  };
  if (previous?.updatedAt) body.expected_updated_at = previous.updatedAt;
  if (!previous) return body;
  const same =
    previous.bio === record.bio &&
    previous.talkGuidance === record.talkGuidance &&
    previous.gp.name === record.gp.name &&
    previous.gp.phone === record.gp.phone &&
    JSON.stringify(previous.thingsLoved) === JSON.stringify(record.thingsLoved) &&
    JSON.stringify(previous.sensoryAndComfort) === JSON.stringify(record.sensoryAndComfort) &&
    JSON.stringify(previous.dailyCareAndAids) === JSON.stringify(record.dailyCareAndAids) &&
    JSON.stringify(previous.communication) === JSON.stringify(record.communication) &&
    JSON.stringify(previous.phrases) === JSON.stringify(record.phrases);
  return same ? null : body;
}

function allergyChanged(before: Allergy, after: Allergy): boolean {
  return (
    before.name !== after.name ||
    before.severity !== after.severity ||
    before.note !== after.note ||
    before.isFoodAllergy !== after.isFoodAllergy ||
    before.isMedicineAllergy !== after.isMedicineAllergy
  );
}

async function syncAllergies(childId: number, previous: Allergy[], next: Allergy[]): Promise<void> {
  const prevById = new Map(previous.map((row) => [row.id, row]));
  const nextIds = new Set(next.map((row) => row.id));
  for (const row of previous) {
    if (!nextIds.has(row.id) && isServerId(row.id)) {
      await deleteAllergy(childId, row.id);
    }
  }
  for (const row of next) {
    const before = prevById.get(row.id);
    if (!before || !isServerId(row.id)) {
      await createAllergy(childId, {
        name: row.name,
        severity: row.severity,
        note: row.note,
        is_food_allergy: row.isFoodAllergy,
        is_medicine_allergy: row.isMedicineAllergy,
      });
      continue;
    }
    if (allergyChanged(before, row)) {
      await patchAllergy(childId, row.id, {
        name: row.name,
        severity: row.severity,
        note: row.note,
        is_food_allergy: row.isFoodAllergy,
        is_medicine_allergy: row.isMedicineAllergy,
      });
    }
  }
}

async function syncContacts(childId: number, previous: EmergencyContact[], next: EmergencyContact[]): Promise<void> {
  const prevById = new Map(previous.map((row) => [row.id, row]));
  const nextIds = new Set(next.map((row) => row.id));
  for (const row of previous) {
    if (!nextIds.has(row.id) && isServerId(row.id)) await deleteContact(childId, row.id);
  }
  for (const [index, row] of next.entries()) {
    const before = prevById.get(row.id);
    if (!before || !isServerId(row.id)) {
      await createContact(childId, { name: row.name, role: row.role, phone: row.phone, clinic: row.clinic, sort_order: index });
      continue;
    }
    if (before.name !== row.name || before.role !== row.role || before.phone !== row.phone || before.clinic !== row.clinic) {
      await patchContact(childId, row.id, { name: row.name, role: row.role, phone: row.phone, clinic: row.clinic, sort_order: index });
    }
  }
}

export async function saveLighthouse(record: LighthouseRecord): Promise<LighthouseRecord> {
  const previous = (await readCachedLighthouse(record.childId)) ?? emptyLighthouse(record.childId);
  try {
    const patch = profilePatch(record, previous.updatedAt || previous.bio || previous.thingsLoved.length ? previous : null);
    if (patch) await patchLighthouse(record.childId, patch);
    await syncAllergies(record.childId, previous.allergies, record.allergies);
    if (JSON.stringify(previous.emergencySteps.map((row) => row.text)) !== JSON.stringify(record.emergencySteps.map((row) => row.text))) {
      await putEmergencySteps(
        record.childId,
        record.emergencySteps.map((row) => ({ text: row.text })),
      );
    }
    await syncContacts(record.childId, previous.emergencyContacts, record.emergencyContacts);
    const mapped = mapLighthouse(await getLighthouse(record.childId));
    return cacheLighthouse(fromMapped(mapped, record));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'conflict') {
      const latest = parseLighthousePayload(error.payload?.lighthouse);
      if (latest) await cacheLighthouse(fromMapped(latest, previous));
    }
    throw error;
  }
}

export async function addLighthouseAllergy(
  childId: number,
  draft: { name: string; severity: string; note: string; isFoodAllergy?: boolean; isMedicineAllergy?: boolean },
): Promise<LighthouseRecord> {
  await createAllergy(childId, {
    name: draft.name,
    severity: draft.severity,
    note: draft.note,
    is_food_allergy: draft.isFoodAllergy ?? true,
    is_medicine_allergy: draft.isMedicineAllergy ?? false,
  });
  const mapped = mapLighthouse(await getLighthouse(childId));
  return cacheLighthouse(fromMapped(mapped, memory.get(childId)));
}

export function peekLighthouse(childId: number): LighthouseRecord | null {
  return memory.get(childId) ?? null;
}

export function defaultDraft(childId: number): ShareDraft {
  return {
    childId,
    recipient: 'Babysitter — Chloe',
    expiry: '7d',
    sections: { ...DEFAULT_SHARE_SECTIONS },
  };
}

export function readShareDraft(childId: number): ShareDraft {
  if (draftMemory && draftMemory.childId === childId) return draftMemory;
  return defaultDraft(childId);
}

export function writeShareDraft(draft: ShareDraft): void {
  draftMemory = draft;
}

export function shareStatusLine(share: ShareRecord): string {
  if (share.revoked) return 'Revoked · Link no longer works';
  const expiry = share.expiresLabel ?? expiryPreview(share.expiry);
  const activity = share.activityLabel ?? 'Not opened yet';
  return `${expiry} · ${activity}`;
}

async function cacheShares(childId: number, shares: ShareRecord[]): Promise<ShareRecord[]> {
  shareMemory.set(childId, shares);
  await writeChunked(shareKey(childId), shares);
  return shares;
}

async function readCachedShares(childId: number): Promise<ShareRecord[] | null> {
  const cached = shareMemory.get(childId);
  if (cached) return cached;
  const stored = await readChunked<ShareRecord[]>(shareKey(childId));
  if (stored) {
    shareMemory.set(childId, stored);
    return stored;
  }
  return null;
}

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

export async function loadShares(childId: number, signal?: AbortSignal): Promise<ShareRecord[]> {
  try {
    const list = await listShares(childId, signal);
    return cacheShares(childId, list.shares.map(mapShare));
  } catch (error) {
    if (isForbidden(error)) return cacheShares(childId, []);
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedShares(childId)) ?? [];
  }
}

export async function createShareLink(draft: ShareDraft): Promise<{ shares: ShareRecord[]; token: string; created: ShareRecord }> {
  const created = mapShare(
    await createShare(draft.childId, {
      recipient: draft.recipient.trim(),
      expiry: draft.expiry,
      sections: draft.sections,
    }),
  );
  const shares = await loadShares(draft.childId);
  return { shares, token: created.token ?? '', created };
}

export async function revokeShare(childId: number, id: string): Promise<ShareRecord[]> {
  await revokeShareLink(childId, id);
  return loadShares(childId);
}

export async function updateShareLink(
  childId: number,
  id: string,
  patch: { recipient?: string; expiry?: ShareExpiry; sections?: Record<ShareSectionKey, boolean> },
): Promise<ShareRecord[]> {
  await patchShare(childId, id, {
    recipient: patch.recipient?.trim(),
    expiry: patch.expiry,
    sections: patch.sections,
  });
  return loadShares(childId);
}

export function peekShares(childId: number): ShareRecord[] | null {
  return shareMemory.get(childId) ?? null;
}

export function useLighthouse() {
  const { activeChild, me } = useSession();
  const childId = activeChild?.id ?? 0;
  const parentName = firstWord(me?.profile.name) || 'Parent';
  return useQuery({
    queryKey: keys.lighthouse(childId),
    queryFn: ({ signal }) => loadLighthouse(activeChild!, parentName, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveLighthouse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveLighthouse,
    onSuccess: (record) => {
      client.setQueryData(keys.lighthouse(record.childId), record);
      void invalidateAllergyQueries(client, record.childId);
    },
    onError: (error, record) => {
      if (!(error instanceof ApiError) || error.code !== 'conflict') return;
      const latest = parseLighthousePayload(error.payload?.lighthouse);
      if (!latest) return;
      const mapped = fromMapped(latest, record);
      client.setQueryData(keys.lighthouse(record.childId), mapped);
    },
  });
}

export function useLighthouseShares() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.lighthouseShares(childId),
    queryFn: ({ signal }) => loadShares(childId, signal),
    enabled: childId > 0,
  });
}
