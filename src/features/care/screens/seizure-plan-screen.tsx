import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { getSeizurePlan } from '@/api/endpoints/care-seizure-plan';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { careArt } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { SectionLabel, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useLighthouseShares } from '@/features/care/stores/lighthouse-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { activeShares } from '@/features/care/stores/sharing-store';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { wordsFor } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

export function seizurePlanText(
  plan: {
    banner_title?: string;
    banner_body?: string;
    looks_like?: string[];
    steps?: { title: string; detail?: string | null }[];
    medicine_location?: string | null;
    rescue_medicine?: { name: string; dose?: string | null } | null;
  },
  possessive = 'their',
): string {
  const lines = [
    plan.banner_title || 'Stay calm · Time the seizure',
    plan.banner_body || 'Never put anything in their mouth',
    '',
    `What ${possessive} seizures look like`,
    ...(plan.looks_like ?? []).map((item) => `• ${item}`),
    '',
    'Step-by-step response',
    ...(plan.steps ?? []).map((step, index) => `${index + 1}. ${step.title}${step.detail ? ` — ${step.detail}` : ''}`),
  ];
  if (plan.rescue_medicine?.name) {
    lines.push('', `Rescue medicine: ${plan.rescue_medicine.name}${plan.rescue_medicine.dose ? ` · ${plan.rescue_medicine.dose}` : ''}`);
  }
  if (plan.medicine_location) lines.push(plan.medicine_location);
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n');
}

export function SeizurePlanScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, ready } = useSession();
  const access = useCareAccess();
  const carer = isCarer(access) || !access.canEditMedical;
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || 'Child';
  const query = useQuery({
    queryKey: keys.seizurePlan(childId),
    queryFn: ({ signal }) => getSeizurePlan(childId, signal),
    enabled: childId > 0,
  });
  const sharesQuery = useLighthouseShares();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/lighthouse?tab=medical' as Href));
  const goEdit = () => router.push('/(tabs)/care/seizure-plan/edit' as Href);

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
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
        <CarePageHeader title="Seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading seizure plan…</Text>
      </Screen>
    );
  }

  if (!activeChild || !query.data) {
    return (
      <Screen>
        <CarePageHeader title="Seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Choose a child to open Seizure plan.</Text>
      </Screen>
    );
  }

  const plan = query.data;
  const canEdit = !carer && (plan.permissions?.can_edit ?? true);

  if (!plan.exists) {
    return (
      <Screen>
        <CarePageHeader title="Seizure plan" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <View
          style={{
            marginTop: 18,
            padding: 18,
            borderRadius: 18,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            gap: 12,
          }}>
          <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>
            {canEdit ? `Add ${name}'s seizure plan` : `${name}'s seizure plan is not added yet`}
          </Text>
          <Text variant="small" style={{ color: parent.color.ink2 }}>
            Keep the calm steps, rescue medicine, and where it is kept in one place.
          </Text>
          {canEdit ? <Button label="Add" onPress={goEdit} /> : null}
        </View>
      </Screen>
    );
  }

  const looksLike = plan.looks_like ?? [];
  const steps = plan.steps ?? [];
  const bannerTitle = plan.banner_title || 'Stay calm · Time the seizure';
  const words = wordsFor(activeChild?.pronouns, name);
  const bannerBody = plan.banner_body || 'Never put anything in their mouth';

  const shareCard = async () => {
    const live = activeShares(sharesQuery.data);
    if (live.length) {
      router.push('/(tabs)/care/share-lighthouse?seizure=1' as Href);
      return;
    }
    const outcome = await shareContent({ title: `${name}'s seizure plan`, message: seizurePlanText(plan, words.possessive) });
    if (outcome === 'copied') toast.show(shareCopiedToast());
    if (outcome === 'failed') toast.show(shareFailedToast());
  };

  return (
    <Screen
      footer={
        <Button label="Share emergency card" onPress={() => void shareCard()} />
      }>
      <CarePageHeader
        title="Seizure plan"
        childName={name}
        child={activeChild}
        onBack={goBack}
        showChildLine={false}
        onEdit={canEdit ? goEdit : undefined}
      />

      <View
        style={{
          marginTop: 8,
          padding: 14,
          borderRadius: 18,
          backgroundColor: '#FDF1EE',
          borderWidth: 1,
          borderColor: parent.color.dangerSoft,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
        }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: parent.color.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Image source={careArt.shield} style={{ width: 32, height: 32 }} contentFit="contain" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.dangerInk }}>{bannerTitle}</Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.dangerInk }}>
            {bannerBody}
          </Text>
        </View>
      </View>

      <SectionLabel>{`WHAT ${words.possessive.toUpperCase()} SEIZURES LOOK LIKE`}</SectionLabel>
      <WhiteCard>
        {looksLike.length ? (
          looksLike.map((item, index) => (
            <View
              key={`${item}-${index}`}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === looksLike.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 10,
              }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: parent.color.accent, marginTop: 6 }} />
              <Text style={{ ...geist('500'), flex: 1, fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{item}</Text>
            </View>
          ))
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              No signs added yet.
            </Text>
          </View>
        )}
      </WhiteCard>

      <SectionLabel>STEP-BY-STEP RESPONSE</SectionLabel>
      <WhiteCard>
        {steps.length ? (
          steps.map((step, index) => (
            <View
              key={`${step.title}-${index}`}
              style={{
                padding: 14,
                borderBottomWidth: index === steps.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
                flexDirection: 'row',
                gap: 10,
              }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: parent.color.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('700'), fontSize: 13, color: parent.color.accent }}>{index + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>{step.title}</Text>
                {step.detail ? (
                  <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                    {step.detail}
                  </Text>
                ) : null}
              </View>
            </View>
          ))
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              No response steps added yet.
            </Text>
          </View>
        )}
      </WhiteCard>

      {plan.medicine_location || plan.rescue_medicine ? (
        <View style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={careArt.medicine} style={{ width: 28, height: 28 }} contentFit="contain" />
          <Text style={{ ...geist('500'), flex: 1, fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>
            {plan.medicine_location ||
              `${plan.rescue_medicine?.name ?? 'Rescue medicine'}${plan.rescue_medicine?.dose ? ` · ${plan.rescue_medicine.dose}` : ''}`}
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}
