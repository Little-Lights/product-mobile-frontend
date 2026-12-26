import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { searchCare, type CareSearchHit } from '@/api/endpoints/care-share';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { useCalmPlan } from '@/features/care/stores/calm-plan-store';
import { useDocuments } from '@/features/care/stores/documents-store';
import { useFood } from '@/features/care/stores/food-store';
import { useJourney } from '@/features/care/stores/journey-store';
import { allergiesLine, lighthouseTitle, talksTabLabel, useLighthouse } from '@/features/care/stores/lighthouse-store';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { medicineLine, useMedicines } from '@/features/care/stores/medicines-store';
import { useCareNotes } from '@/features/care/stores/notes-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useCareOnline } from '@/features/care/stores/sharing-store';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

type SearchHit = {
  id: string;
  section: string;
  title: string;
  detail: string;
  href: Href;
};

function includes(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle);
}

function mapSearchHit(hit: CareSearchHit): SearchHit | null {
  const id = String(hit.id);
  const detail = hit.detail ?? '';
  switch (hit.kind) {
    case 'lighthouse':
      return {
        id: `light-${id}-${hit.title}`,
        section: 'Lighthouse',
        title: hit.title,
        detail,
        href: { pathname: '/(tabs)/care/lighthouse', params: { tab: 'about' } } as Href,
      };
    case 'allergy':
    case 'emergency_step':
    case 'emergency_contact':
      return {
        id: `${hit.kind}-${id}`,
        section: 'Lighthouse',
        title: hit.title,
        detail,
        href: { pathname: '/(tabs)/care/lighthouse', params: { tab: 'medical' } } as Href,
      };
    case 'safe_food':
    case 'mealtime_tip':
      return {
        id: `${hit.kind}-${id}`,
        section: 'Food & meals',
        title: hit.title,
        detail,
        href: '/(tabs)/care/food' as Href,
      };
    case 'medicine':
      return {
        id: `med-${id}`,
        section: 'Medicines',
        title: hit.title,
        detail,
        href: '/(tabs)/care/medicines' as Href,
      };
    case 'calm_plan':
      return {
        id: `calm-${id}`,
        section: 'Calm plan',
        title: hit.title,
        detail,
        href: '/(tabs)/care/calm-plan' as Href,
      };
    case 'journey':
      return {
        id: `journey-${id}`,
        section: 'Journey',
        title: hit.title,
        detail,
        href: '/(tabs)/care/journey' as Href,
      };
    case 'document':
      return {
        id: `doc-${id}`,
        section: 'Documents',
        title: hit.title,
        detail,
        href: `/(tabs)/care/documents/${id}` as Href,
      };
    case 'note':
      return {
        id: `note-${id}`,
        section: 'Notes',
        title: hit.title,
        detail,
        href: '/(tabs)/care/notes' as Href,
      };
    default:
      return null;
  }
}

export function CareSearchScreen() {
  const router = useRouter();
  const { activeChild, ready } = useSession();
  const access = useCareAccess();
  const online = useCareOnline();
  const lighthouse = useLighthouse();
  const food = useFood();
  const medicines = useMedicines();
  const calm = useCalmPlan();
  const notes = useCareNotes();
  const documents = useDocuments();
  const journey = useJourney();
  const name = firstWord(activeChild?.name) || 'Child';
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const childId = activeChild?.id ?? 0;
  const remoteQuery = useQuery({
    queryKey: keys.careSearch(childId, debounced),
    queryFn: async ({ signal }) => {
      return searchCare(childId, debounced, signal);
    },
    enabled: online && Boolean(debounced) && childId > 0,
  });

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));
  const needle = query.trim().toLowerCase();
  const carer = isCarer(access);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const localResults = useMemo(() => {
    if (!needle) return [] as SearchHit[];
    const hits: SearchHit[] = [];
    const light = lighthouse.data;
    if (light) {
      const about = [light.bio, ...light.thingsLoved.map((row) => row.label), ...light.sensoryAndComfort.map((row) => `${row.title} ${row.detail}`), ...light.dailyCareAndAids.map((row) => `${row.title} ${row.detail}`)].join(' ');
      if (includes(about, needle)) {
        hits.push({
          id: 'light-about',
          section: lighthouseTitle(activeChild),
          title: 'About & daily care',
          detail: light.bio,
          href: { pathname: '/(tabs)/care/lighthouse', params: { tab: 'about' } } as Href,
        });
      }
      const talks = [...light.communication.map((row) => `${row.title} ${row.detail}`), ...light.phrases.map((row) => `${row.phrase} ${row.meaning}`), light.talkGuidance].join(' ');
      if (includes(talks, needle)) {
        hits.push({
          id: 'light-talks',
          section: lighthouseTitle(activeChild),
          title: talksTabLabel(activeChild),
          detail: light.talkGuidance,
          href: { pathname: '/(tabs)/care/lighthouse', params: { tab: 'talks' } } as Href,
        });
      }
      const medical = [allergiesLine(light.allergies), ...light.emergencySteps.map((row) => row.text), light.gp.name, ...light.emergencyContacts.map((row) => `${row.name} ${row.role}`)].join(' ');
      if (includes(medical, needle) || light.allergies.some((row) => includes(`${row.name} ${row.note} ${row.severity}`, needle))) {
        hits.push({
          id: 'light-medical',
          section: lighthouseTitle(activeChild),
          title: 'Medical & allergies',
          detail: allergiesLine(light.allergies) || 'Emergency steps and contacts',
          href: { pathname: '/(tabs)/care/lighthouse', params: { tab: 'medical' } } as Href,
        });
      }
    }

    const foodRecord = food.data;
    if (foodRecord) {
      const allergyText = (light?.allergies ?? []).filter((row) => row.isFoodAllergy).map((row) => `${row.name} ${row.note}`).join(' ');
      const foodText = [allergyText, ...foodRecord.safeFoods.map((row) => `${row.name} ${row.note ?? ''}`), ...foodRecord.mealtimeTips.map((row) => row.text)].join(' ');
      if (includes(foodText, needle)) {
        hits.push({
          id: 'food',
          section: 'Food & meals',
          title: 'Safe foods & mealtime tips',
          detail: foodRecord.safeFoods.map((row) => row.name).join(', ') || 'Food guide',
          href: '/(tabs)/care/food' as Href,
        });
      }
    }

    for (const medicine of medicines.data?.medicines ?? []) {
      if (medicine.archived) continue;
      if (includes(`${medicine.name} ${medicine.dose} ${medicineLine(medicine)} ${medicine.prescribedBy ?? ''}`, needle)) {
        hits.push({
          id: `med-${medicine.id}`,
          section: 'Medicines',
          title: medicine.name,
          detail: medicineLine(medicine),
          href: '/(tabs)/care/medicines' as Href,
        });
      }
    }

    const plan = calm.data;
    if (plan) {
      const calmText = [...plan.signs.map((row) => row.label), ...plan.whatHelps.map((row) => `${row.title} ${row.detail}`), ...plan.trySaying.map((row) => row.phrase), plan.pleaseDont].join(' ');
      if (includes(calmText, needle)) {
        hits.push({
          id: 'calm',
          section: 'Calm plan',
          title: 'Signs, what helps & phrases',
          detail: plan.whatHelps[0]?.title ?? 'Calm plan',
          href: '/(tabs)/care/calm-plan' as Href,
        });
      }
    }

    for (const note of notes.data?.notes ?? []) {
      if (carer && note.visibility === 'parents') continue;
      if (includes(`${note.title} ${note.body} ${note.tag}`, needle)) {
        hits.push({
          id: `note-${note.id}`,
          section: 'Notes',
          title: note.title,
          detail: note.body,
          href: '/(tabs)/care/notes' as Href,
        });
      }
    }

    if (!carer) {
      for (const doc of documents.data?.documents ?? []) {
        if (includes(`${doc.title} ${doc.category}`, needle)) {
          hits.push({
            id: `doc-${doc.id}`,
            section: 'Documents',
            title: doc.title,
            detail: doc.category,
            href: `/(tabs)/care/documents/${doc.id}` as Href,
          });
        }
      }
    }

    for (const moment of journey.data?.moments ?? []) {
      if (includes(`${moment.title} ${moment.body} ${moment.tag}`, needle)) {
        hits.push({
          id: `journey-${moment.id}`,
          section: 'Journey',
          title: moment.title,
          detail: moment.body,
          href: '/(tabs)/care/journey' as Href,
        });
      }
    }

    return hits;
  }, [activeChild, calm.data, carer, documents.data?.documents, food.data, journey.data?.moments, lighthouse.data, medicines.data?.medicines, needle, notes.data?.notes]);

  const remoteResults = remoteQuery.data?.results.map(mapSearchHit).filter((hit): hit is SearchHit => Boolean(hit));
  const remoteReady = online && Boolean(needle) && debounced.toLowerCase() === needle;
  const searchFailed = remoteReady && remoteQuery.isError;
  const results = remoteReady && remoteResults ? remoteResults : searchFailed ? [] : localResults;

  if (!ready) {
    return (
      <Screen>
        <CarePageHeader title="Search Care" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading search…</Text>
      </Screen>
    );
  }

  return (
    <Screen keyboard>
      <CarePageHeader title="Search Care" childName={name} child={activeChild} onBack={goBack} />
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={`Search ${name}'s care`}
        left={<Icon name="search" size={18} color={parent.color.ink3} />}
        right={
          query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8}>
              <Icon name="close-x" size={16} color={parent.color.ink3} />
            </Pressable>
          ) : null
        }
        accessibilityLabel={`Search ${name}'s care`}
        autoFocus
      />

      {!needle ? (
        <Text variant="small" style={{ marginTop: 16, color: parent.color.ink2 }}>
          Search Lighthouse, food, medicines, calm plan, notes, documents, and journey.
        </Text>
      ) : searchFailed ? (
        <ErrorState
          title="Search didn't load"
          body="Care search could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void remoteQuery.refetch()}
        />
      ) : remoteReady && remoteQuery.isFetching && !remoteResults ? (
        <Text variant="small" style={{ marginTop: 16, color: parent.color.ink2 }}>
          Searching…
        </Text>
      ) : results.length === 0 ? (
        <View style={{ marginTop: 18 }}>
          <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>No matches for &quot;{query.trim()}&quot;</Text>
          <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
            Try a shorter word, a medicine name, or an allergy such as peanut.
          </Text>
        </View>
      ) : (
        <View style={{ marginTop: 18 }}>
          <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3, marginBottom: 8 }}>
            {results.length} {results.length === 1 ? 'MATCH' : 'MATCHES'} FOR &quot;{query.trim().toUpperCase()}&quot;
          </Text>
          <WhiteCard>
            {results.map((hit, index) => (
              <Pressable
                key={hit.id}
                accessibilityRole="button"
                accessibilityLabel={hit.title}
                onPress={() => router.push(hit.href)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderBottomWidth: index === results.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{hit.section}</Text>
                  <Text style={{ ...geist('600'), marginTop: 2, fontSize: 15, color: parent.color.ink }}>{hit.title}</Text>
                  {hit.detail ? (
                    <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }} numberOfLines={2}>
                      {hit.detail}
                    </Text>
                  ) : null}
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
            ))}
          </WhiteCard>
        </View>
      )}
    </Screen>
  );
}
