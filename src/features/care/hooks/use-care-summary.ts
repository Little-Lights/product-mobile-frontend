import type { ImageSource } from 'expo-image';
import type { Href } from 'expo-router';

import type { ChildRead } from '@/api/schemas';
import { careArt } from '@/features/care/lib/art';
import { calmTileSubtitle, useCalmPlan, type CalmPlanRecord } from '@/features/care/stores/calm-plan-store';
import { documentsTileSubtitle, useDocuments, type DocumentsRecord } from '@/features/care/stores/documents-store';
import { foodTileSubtitle, useFood, type FoodRecord } from '@/features/care/stores/food-store';
import { foodAllergyName, useLighthouse, type LighthouseRecord } from '@/features/care/stores/lighthouse-store';
import { journeyTileSubtitle, useJourney, type JourneyRecord } from '@/features/care/stores/journey-store';
import { notesTileSubtitle, useCareNotes, type CareNotesRecord } from '@/features/care/stores/notes-store';
import { observationsTileSubtitle, useObservations, type ObservationsRecord } from '@/features/care/stores/observations-store';
import {
  medicinesTileSubtitle,
  todayLogs,
  useMedicines,
  type MedicinesRecord,
} from '@/features/care/stores/medicines-store';
import { wordsFor } from '@/constants/profile-catalog';
import { useSession } from '@/providers/session-provider';
import { firstWord } from '@/utils/name';

export type CareBadgeTone = 'ok' | 'stone' | 'allergy';

export type CareTile = {
  key: 'medicines' | 'calm-plan' | 'food' | 'documents' | 'notes' | 'journey' | 'observations';
  title: string;
  subtitle: string;
  href: Href;
  art: ImageSource;
  tint: string;
  badge?: { label: string; tone: CareBadgeTone };
};

export type CareSummary = {
  childName: string;
  firstName: string;
  lighthouseTitle: string;
  lighthouseSubtitle: string;
  tiles: CareTile[];
  safetySubtitle: string;
};

function haystack(child: ChildRead | null): string {
  if (!child) return '';
  const bits = [
    ...(child.story ?? []),
    ...(child.loves ?? []),
    ...(child.categories ?? []),
    ...(child.communication ?? []),
    child.story_note ?? '',
    child.communication_note ?? '',
    child.personalization_questions ? JSON.stringify(child.personalization_questions) : '',
  ];
  return bits.join(' ').toLowerCase();
}

/** Food-allergy badge text when the child record already names one. */
export function foodAllergyBadge(child: ChildRead | null): string | null {
  const text = haystack(child);
  if (!text) return null;
  if (/\bpeanuts?\b/.test(text)) return 'Peanut';
  if (/\btree nuts?\b/.test(text)) return 'Tree nut';
  if (/\b(dairy|milk)\b/.test(text) && /\ballerg/.test(text)) return 'Dairy';
  if (/\begg\b/.test(text) && /\ballerg/.test(text)) return 'Egg';
  if (/\b(food allerg|allerg)/.test(text)) return 'Allergy';
  return null;
}

export function careSummaryFor(
  child: ChildRead | null,
  medicines?: MedicinesRecord | null,
  extras?: {
    documents?: DocumentsRecord | null;
    notes?: CareNotesRecord | null;
    journey?: JourneyRecord | null;
    food?: FoodRecord | null;
    calm?: CalmPlanRecord | null;
    lighthouse?: LighthouseRecord | null;
    observations?: ObservationsRecord | null;
  },
): CareSummary {
  const childName = child?.name?.trim() || '';
  const firstName = firstWord(childName) || 'Child';
  const words = wordsFor(child?.pronouns, firstName);
  const talks =
    words.subject === firstName
      ? `how ${firstName} talks`
      : `how ${words.subject} talks`;
  const allergy = foodAllergyName(extras?.lighthouse) ?? foodAllergyBadge(child);
  const medicineRecord = medicines ?? null;
  const loggedToday = todayLogs(medicineRecord).length;
  const documents = extras?.documents ?? null;
  const notes = extras?.notes ?? null;
  const journey = extras?.journey ?? null;
  const food = extras?.food ?? null;
  const calm = extras?.calm ?? null;

  return {
    childName,
    firstName,
    lighthouseTitle: `${words.cap} Lighthouse`,
    lighthouseSubtitle: `About ${firstName}, ${talks} & medical info`,
    safetySubtitle: 'Share links & access history',
    tiles: [
      {
        key: 'medicines',
        title: 'Medicines',
        subtitle: medicinesTileSubtitle(medicineRecord),
        href: '/(tabs)/care/medicines' as Href,
        art: careArt.medicine,
        tint: '#F7EDE4',
        badge: loggedToday ? { label: `${loggedToday} logged`, tone: 'ok' } : undefined,
      },
      {
        key: 'calm-plan',
        title: 'Calm plan',
        subtitle: calmTileSubtitle(calm),
        href: '/(tabs)/care/calm-plan' as Href,
        art: careArt.lifebuoy,
        tint: '#EEF4EB',
        badge: calm?.whatHelps.some((row) => row.showOnPip) ? { label: 'On Pip', tone: 'stone' } : undefined,
      },
      {
        key: 'food',
        title: 'Food & meals',
        subtitle: foodTileSubtitle(food),
        href: '/(tabs)/care/food' as Href,
        art: careArt.snack,
        tint: '#FCF2E3',
        badge: allergy ? { label: allergy, tone: 'allergy' } : undefined,
      },
      {
        key: 'documents',
        title: 'Documents',
        subtitle: documentsTileSubtitle(documents),
        href: '/(tabs)/care/documents' as Href,
        art: careArt.folder,
        tint: '#EEF1F8',
      },
      {
        key: 'notes',
        title: 'Notes',
        subtitle: notesTileSubtitle(notes),
        href: '/(tabs)/care/notes' as Href,
        art: careArt.note,
        tint: '#F5EFF8',
      },
      {
        key: 'journey',
        title: 'Journey',
        subtitle: journeyTileSubtitle(journey),
        href: '/(tabs)/care/journey' as Href,
        art: careArt.journey,
        tint: '#FBF0F0',
      },
      {
        key: 'observations',
        title: 'Observations',
        subtitle: observationsTileSubtitle(extras?.observations),
        href: '/(tabs)/care/observations' as Href,
        art: careArt.note,
        tint: '#F3F0E8',
      },
    ],
  };
}

export function useCareSummary(): CareSummary {
  const { activeChild } = useSession();
  const lighthouse = useLighthouse();
  const medicines = useMedicines();
  const documents = useDocuments();
  const notes = useCareNotes();
  const journey = useJourney();
  const food = useFood();
  const calm = useCalmPlan();
  const observations = useObservations();
  return careSummaryFor(activeChild, medicines.data, {
    documents: documents.data,
    notes: notes.data,
    journey: journey.data,
    food: food.data,
    calm: calm.data,
    lighthouse: lighthouse.data,
    observations: observations.data,
  });
}
