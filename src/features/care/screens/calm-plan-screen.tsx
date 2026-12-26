import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useCareAccess } from '@/features/care/lib/carer-access';
import { helpArt } from '@/features/care/lib/calm-plan-art';
import { pleaseDontItems, useCalmPlan, type WhatHelps } from '@/features/care/stores/calm-plan-store';
import { HeaderBack, HeaderPill, LighthouseHeader, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function CalmPlanScreen() {
  const router = useRouter();
  const { activeChild, ready } = useSession();
  const planQuery = useCalmPlan();
  const access = useCareAccess();
  const canEdit = access.canEditMedical;
  const record = planQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const dontItems = record ? pleaseDontItems(record.pleaseDont) : [];

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));
  const goEdit = () => router.push('/(tabs)/care/calm-plan/edit' as Href);
  const goPip = () => router.push('/(tabs)/care/calm-plan/pip' as Href);

  if (planQuery.isError) {
    return (
      <Screen>
        <LighthouseHeader title="Calm plan" child={activeChild} left={<HeaderBack onPress={goBack} />} />
        <ErrorState
          title="Calm plan didn't load"
          body="The calm plan could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={planQuery.error}
          onRetry={() => void planQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <LighthouseHeader title="Calm plan" child={activeChild} left={<HeaderBack onPress={goBack} />} />
        <Text variant="t2">Loading calm plan…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <LighthouseHeader title="Calm plan" child={activeChild} left={<HeaderBack onPress={goBack} />} />
        <Text variant="t2">Choose a child to open Calm plan.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <LighthouseHeader
        title="Calm plan"
        child={activeChild}
        left={<HeaderBack onPress={goBack} />}
        right={canEdit ? <HeaderPill label="Edit" onPress={goEdit} /> : undefined}
      />

      <SectionHead left="YOU MIGHT NOTICE" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {record.signs.length ? (
          record.signs.map((sign) => (
            <View
              key={sign.id}
              style={{
                height: 34,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink }}>{sign.label}</Text>
            </View>
          ))
        ) : (
          <Text variant="small" style={{ color: parent.color.ink2 }}>
            Add the signs you notice before {name} needs a break.
          </Text>
        )}
      </View>

      <SectionHead left="WHAT HELPS" right="Synced to Pip's calm screen" />
      <WhiteCard>
        {record.whatHelps.map((item, index) => (
          <HelpRow key={item.id} item={item} last={index === record.whatHelps.length - 1} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview on Pip"
          onPress={goPip}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 14,
            borderTopWidth: record.whatHelps.length ? 1 : 0,
            borderTopColor: parent.color.border,
          }}>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.accent }}>Preview on Pip</Text>
        </Pressable>
      </WhiteCard>

      <SectionHead left="TRY SAYING" />
      <WhiteCard>
        {record.trySaying.length ? (
          record.trySaying.map((row, index) => (
            <View
              key={row.id}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === record.trySaying.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
              }}>
              <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{`"${row.phrase}"`}</Text>
            </View>
          ))
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              Add a short phrase that helps {name} feel safe.
            </Text>
          </View>
        )}
      </WhiteCard>

      <SectionHead left="PLEASE DON'T" />
      <View style={{ gap: 8 }}>
        {dontItems.length ? (
          dontItems.map((item, index) => (
            <View
              key={`${index}-${item}`}
              style={{
                padding: 14,
                borderRadius: 18,
                backgroundColor: '#FDF1EE',
                borderWidth: 1,
                borderColor: parent.tile.blush,
              }}>
              <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{item}</Text>
            </View>
          ))
        ) : (
          <View
            style={{
              padding: 14,
              borderRadius: 18,
              backgroundColor: '#FDF1EE',
              borderWidth: 1,
              borderColor: parent.tile.blush,
            }}>
            <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 21, color: parent.color.ink }}>
              {`Add what carers should avoid while ${name} is calming down.`}
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

function HelpRow({ item, last }: { item: WhatHelps; last: boolean }) {
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}>
      <Image source={helpArt(item.icon, item.title)} style={{ width: 36, height: 36 }} contentFit="contain" />
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>{item.title}</Text>
        {item.detail ? (
          <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
            {item.detail}
          </Text>
        ) : null}
      </View>
      {item.showOnPip ? (
        <View
          style={{
            height: 22,
            paddingHorizontal: 8,
            borderRadius: 999,
            backgroundColor: parent.color.successSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 11, color: parent.color.success }}>On Pip</Text>
        </View>
      ) : null}
    </View>
  );
}

function SectionHead({ left, right }: { left: string; right?: string }) {
  return (
    <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>{left}</Text>
      {right ? (
        <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3, flexShrink: 1, textAlign: 'right' }}>{right}</Text>
      ) : null}
    </View>
  );
}
