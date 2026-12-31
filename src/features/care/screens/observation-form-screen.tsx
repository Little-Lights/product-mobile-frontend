import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import type {
  ObservationBehaviour,
  ObservationCommunication,
  ObservationKind,
  ObservationMeals,
  ObservationMood,
  ObservationSleep,
} from '@/api/endpoints/care-observations';
import { ApiError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { observationsHome, useObservationsBase } from '@/features/care/lib/observations-path';
import {
  currentPeriodStart,
  OBSERVATION_BEHAVIOURS,
  OBSERVATION_COMMUNICATIONS,
  OBSERVATION_MEALS,
  OBSERVATION_MOODS,
  OBSERVATION_SLEEPS,
  observationForPeriod,
  saveObservation,
  useObservations,
  useObservationsCache,
} from '@/features/care/stores/observations-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function asKind(value: string | string[] | undefined): ObservationKind {
  return value === 'weekly' ? 'weekly' : 'daily';
}

export function ObservationFormScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const base = useObservationsBase();
  const { activeChild, ready } = useSession();
  const query = useObservations();
  const cache = useObservationsCache();
  const record = query.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const kind = asKind(params.kind);
  const existing = useMemo(() => {
    if (!record) return undefined;
    if (params.id) return record.observations.find((row) => row.id === params.id);
    return observationForPeriod(record, kind, currentPeriodStart(kind));
  }, [kind, params.id, record]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(base as Href));

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Log observation" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Observations didn't load"
          body="Observation logs could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title="Log observation" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading observations…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <CarePageHeader title="Log observation" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Choose a child to log an observation.</Text>
      </Screen>
    );
  }

  if (!record.canEdit) {
    return (
      <Screen>
        <CarePageHeader title="Log observation" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Only parents can create or edit observation logs.</Text>
      </Screen>
    );
  }

  return (
    <ObservationFormBody
      key={existing?.id ?? `new-${kind}`}
      childId={activeChild.id}
      name={name}
      child={activeChild}
      kind={existing?.kind ?? kind}
      existing={existing}
      onBack={goBack}
      onSaved={(next) => {
        cache(next);
        toast.show({ title: existing ? 'Observation updated.' : 'Observation saved.' });
        router.replace(base as Href);
      }}
      onError={(error) => {
        toast.show({ title: error instanceof ApiError ? error.message : 'Could not save the observation.' });
      }}
      onCancel={() => (router.canGoBack() ? router.back() : router.replace(observationsHome(base) as Href))}
    />
  );
}

function ObservationFormBody({
  childId,
  name,
  child,
  kind,
  existing,
  onBack,
  onSaved,
  onError,
  onCancel,
}: {
  childId: number;
  name: string;
  child: NonNullable<ReturnType<typeof useSession>['activeChild']>;
  kind: ObservationKind;
  existing: ReturnType<typeof observationForPeriod>;
  onBack: () => void;
  onSaved: (record: Awaited<ReturnType<typeof saveObservation>>) => void;
  onError: (error: unknown) => void;
  onCancel: () => void;
}) {
  const [mood, setMood] = useState<ObservationMood | ''>(existing?.mood ?? '');
  const [sleep, setSleep] = useState<ObservationSleep | ''>(existing?.sleep ?? '');
  const [communication, setCommunication] = useState<ObservationCommunication | ''>(existing?.communication ?? '');
  const [meals, setMeals] = useState<ObservationMeals | ''>(existing?.meals ?? '');
  const [behaviour, setBehaviour] = useState<ObservationBehaviour | ''>(existing?.behaviour ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);
  // Every check-in is optional. Save needs at least one check-in or some note text.
  const canSave =
    Boolean(mood || sleep || communication || meals || behaviour || note.trim()) && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const next = await saveObservation(
        childId,
        {
          kind,
          period_start: existing?.periodStart ?? currentPeriodStart(kind),
          mood: mood || null,
          sleep: sleep || null,
          communication: communication || null,
          meals: meals || null,
          behaviour: behaviour || null,
          note,
        },
        existing?.id,
      );
      onSaved(next);
    } catch (error) {
      onError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen keyboard>
      <CarePageHeader
        title={existing ? 'Edit observation' : kind === 'weekly' ? 'Weekly observation' : 'Daily observation'}
        childName={name}
        child={child}
        onBack={onBack}
      />

      <Field label="Mood" options={OBSERVATION_MOODS} value={mood} onChange={setMood} />
      <Field label="Sleep" options={OBSERVATION_SLEEPS} value={sleep} onChange={setSleep} />
      <Field label="Communication" options={OBSERVATION_COMMUNICATIONS} value={communication} onChange={setCommunication} />
      <Field label="Meals" options={OBSERVATION_MEALS} value={meals} onChange={setMeals} />
      <Field label="Behaviour" options={OBSERVATION_BEHAVIOURS} value={behaviour} onChange={setBehaviour} />

      <View style={{ marginTop: 16 }}>
        <TextField
          label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Anything else you noticed"
          multiline
          maxLength={4000}
        />
      </View>

      <View style={{ marginTop: 20, gap: 8 }}>
        <Button label={saving ? 'Saving…' : 'Save'} onPress={() => void save()} disabled={!canSave} />
        <Button label="Cancel" variant="secondary" onPress={onCancel} />
      </View>
    </Screen>
  );
}

function Field<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T | '';
  onChange: (next: T | '') => void;
}) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={{ ...geist('600'), fontSize: 13, letterSpacing: 0.4, color: parent.color.ink3, marginBottom: 8 }}>
        {label.toUpperCase()}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => (
          <Chip
            key={option}
            label={option}
            selected={value === option}
            onPress={() => onChange(value === option ? '' : option)}
          />
        ))}
      </View>
    </View>
  );
}
