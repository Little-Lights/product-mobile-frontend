import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getSeizurePlan, putSeizurePlan } from '@/api/endpoints/care-seizure-plan';
import { ApiError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { SectionLabel, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { activeMedicines, useMedicines } from '@/features/care/stores/medicines-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

type StepDraft = { title: string; detail: string };

export function SeizurePlanEditScreen() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const { activeChild, ready } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || 'Child';
  const query = useQuery({
    queryKey: keys.seizurePlan(childId),
    queryFn: ({ signal }) => getSeizurePlan(childId, signal),
    enabled: childId > 0,
  });
  const medicines = useMedicines();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/seizure-plan' as Href));

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Edit seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <ErrorState
          title="Seizure plan didn't load"
          body="The seizure plan could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !query.data)) {
    return (
      <Screen>
        <CarePageHeader title="Edit seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading seizure plan…</Text>
      </Screen>
    );
  }

  if (!activeChild || !query.data) {
    return (
      <Screen>
        <CarePageHeader title="Edit seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Choose a child to edit Seizure plan.</Text>
      </Screen>
    );
  }

  return (
    <EditBody
      key={query.data.updated_at ?? 'new'}
      childId={childId}
      childName={name}
      child={activeChild}
      plan={query.data}
      medicines={activeMedicines(medicines.data)}
      onBack={goBack}
      onSaved={async () => {
        await client.invalidateQueries({ queryKey: keys.seizurePlan(childId) });
        router.replace('/(tabs)/care/seizure-plan' as Href);
      }}
      onError={(message) => toast.show({ title: message })}
    />
  );
}

function EditBody({
  childId,
  childName,
  child,
  plan,
  medicines,
  onBack,
  onSaved,
  onError,
}: {
  childId: number;
  childName: string;
  child: ReturnType<typeof useSession>['activeChild'];
  plan: Awaited<ReturnType<typeof getSeizurePlan>>;
  medicines: { id: string; name: string; dose: string }[];
  onBack: () => void;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [bannerTitle, setBannerTitle] = useState(plan.banner_title || 'Stay calm · Time the seizure');
  const [bannerBody, setBannerBody] = useState(plan.banner_body || 'Never put anything in their mouth');
  const [looksLike, setLooksLike] = useState<string[]>(plan.looks_like?.length ? plan.looks_like : ['']);
  const [steps, setSteps] = useState<StepDraft[]>(
    plan.steps?.length ? plan.steps.map((step) => ({ title: step.title, detail: step.detail ?? '' })) : [{ title: '', detail: '' }],
  );
  const [location, setLocation] = useState(plan.medicine_location ?? '');
  const [rescueId, setRescueId] = useState<number | null>(plan.rescue_medicine?.id ?? null);
  const [saving, setSaving] = useState(false);

  const moveStep = (index: number, delta: number) => {
    const next = index + delta;
    if (next < 0 || next >= steps.length) return;
    setSteps((current) => {
      const copy = [...current];
      const [row] = copy.splice(index, 1);
      if (!row) return current;
      copy.splice(next, 0, row);
      return copy;
    });
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await putSeizurePlan(childId, {
        banner_title: bannerTitle.trim(),
        banner_body: bannerBody.trim(),
        looks_like: looksLike.map((item) => item.trim()).filter(Boolean),
        steps: steps
          .map((step) => ({ title: step.title.trim(), detail: step.detail.trim() }))
          .filter((step) => step.title),
        medicine_location: location.trim(),
        rescue_medicine_id: rescueId,
      });
      await onSaved();
    } catch (error) {
      onError(error instanceof ApiError ? error.message : 'Could not save the seizure plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen keyboard footer={<Button label={saving ? 'Saving…' : 'Save seizure plan'} onPress={() => void save()} disabled={saving} />}>
      <CarePageHeader title="Edit seizure plan" childName={childName} child={child} onBack={onBack} showChildLine={false} />

      <SectionLabel>ALERT BANNER</SectionLabel>
      <TextField label="Title" value={bannerTitle} onChangeText={setBannerTitle} placeholder="Stay calm · Time the seizure" />
      <View style={{ height: 12 }} />
      <TextField label="Subtitle" value={bannerBody} onChangeText={setBannerBody} placeholder="Never put anything in their mouth" />

      <SectionLabel>WHAT THEIR SEIZURES LOOK LIKE</SectionLabel>
      <WhiteCard>
        {looksLike.map((item, index) => (
          <View key={`look-${index}`} style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: parent.color.border, gap: 8 }}>
            <TextField label={`Sign ${index + 1}`} value={item} onChangeText={(value) => setLooksLike((current) => current.map((row, i) => (i === index ? value : row)))} />
            <Pressable onPress={() => setLooksLike((current) => current.filter((_, i) => i !== index))}>
              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.danger }}>Remove</Text>
            </Pressable>
          </View>
        ))}
        <Pressable onPress={() => setLooksLike((current) => [...current, ''])} style={{ padding: 14 }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.accent }}>Add a sign</Text>
        </Pressable>
      </WhiteCard>

      <SectionLabel>STEP-BY-STEP RESPONSE</SectionLabel>
      <WhiteCard>
        {steps.map((step, index) => (
          <View key={`step-${index}`} style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: parent.color.border, gap: 8 }}>
            <TextField
              label={`Step ${index + 1}`}
              value={step.title}
              onChangeText={(value) => setSteps((current) => current.map((row, i) => (i === index ? { ...row, title: value } : row)))}
            />
            <TextField
              label="Detail"
              value={step.detail}
              onChangeText={(value) => setSteps((current) => current.map((row, i) => (i === index ? { ...row, detail: value } : row)))}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable onPress={() => moveStep(index, -1)}>
                <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2 }}>Move up</Text>
              </Pressable>
              <Pressable onPress={() => moveStep(index, 1)}>
                <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2 }}>Move down</Text>
              </Pressable>
              <Pressable onPress={() => setSteps((current) => current.filter((_, i) => i !== index))}>
                <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.danger }}>Remove</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {steps.length < 10 ? (
          <Pressable onPress={() => setSteps((current) => [...current, { title: '', detail: '' }])} style={{ padding: 14 }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.accent }}>Add a step</Text>
          </Pressable>
        ) : null}
      </WhiteCard>

      <SectionLabel>RESCUE MEDICINE</SectionLabel>
      <WhiteCard>
        <Pressable
          onPress={() => setRescueId(null)}
          style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: parent.color.border }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: rescueId == null ? parent.color.ink : parent.color.ink2 }}>No rescue medicine</Text>
        </Pressable>
        {medicines.map((row, index) => {
          const id = Number(row.id);
          const on = rescueId === id;
          return (
            <Pressable
              key={row.id}
              onPress={() => setRescueId(id)}
              style={{
                padding: 14,
                borderBottomWidth: index === medicines.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: on ? parent.color.accent : parent.color.ink }}>{row.name}</Text>
              {row.dose ? (
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {row.dose}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </WhiteCard>
      <View style={{ height: 12 }} />
      <TextField
        label="Where it is kept"
        value={location}
        onChangeText={setLocation}
        placeholder="Midazolam is in the front pocket of their blue bag."
        multiline
      />
    </Screen>
  );
}
