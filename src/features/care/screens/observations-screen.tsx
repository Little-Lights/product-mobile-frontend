import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { Segmented, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { observationsHome, useObservationsBase } from '@/features/care/lib/observations-path';
import {
  observationForPeriod,
  observationPeriodLabel,
  observationsOfKind,
  useObservations,
  type Observation,
} from '@/features/care/stores/observations-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import type { ObservationKind } from '@/api/endpoints/care-observations';

function asKind(value: string | string[] | undefined): ObservationKind {
  return value === 'weekly' ? 'weekly' : 'daily';
}

export function ObservationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const base = useObservationsBase();
  const { activeChild, ready } = useSession();
  const query = useObservations();
  const record = query.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const [kind, setKind] = useState<ObservationKind>(asKind(params.kind));
  const canEdit = Boolean(record?.canEdit);
  const rows = useMemo(() => observationsOfKind(record, kind), [kind, record]);
  const current = observationForPeriod(record, kind);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(observationsHome(base) as Href));
  const openCreate = () => {
    router.push(`${base}/new?kind=${kind}` as Href);
  };

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Observations" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Observations didn't load"
          body="Observation logs could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title="Observations" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading observations…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <CarePageHeader title="Observations" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Choose a child to open Observations.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <CarePageHeader
        title="Observations"
        childName={name}
        child={activeChild}
        onBack={goBack}
        onAdd={canEdit ? openCreate : undefined}
      />

      <Segmented
        tabs={[
          { key: 'daily', label: 'Daily' },
          { key: 'weekly', label: 'Weekly' },
        ]}
        value={kind}
        onChange={(next) => setKind(next === 'weekly' ? 'weekly' : 'daily')}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={current ? `Open ${kind} log` : `Log ${kind} observation`}
        onPress={() => {
          if (current) router.push(`${base}/${current.id}` as Href);
          else if (canEdit) router.push(`${base}/new?kind=${kind}` as Href);
        }}
        style={{
          marginTop: 14,
          padding: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
        }}>
        <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>
          {kind === 'daily' ? "Today's observation" : "This week's observation"}
        </Text>
        <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
          {current
            ? `${current.mood} · ${current.sleep}`
            : canEdit
              ? `Log ${kind === 'daily' ? 'today' : 'this week'} for ${name}.`
              : `No ${kind} log yet.`}
        </Text>
      </Pressable>

      <View style={{ marginTop: 16 }}>
        <WhiteCard>
          {rows.length ? (
            rows.map((row, index) => (
              <ObservationRow
                key={row.id}
                row={row}
                last={index === rows.length - 1}
                onPress={() => router.push(`${base}/${row.id}` as Href)}
              />
            ))
          ) : (
            <View style={{ padding: 14 }}>
              <Text variant="small" style={{ color: parent.color.ink2 }}>
                {kind === 'daily' ? 'Daily logs will show here.' : 'Weekly logs will show here.'}
              </Text>
            </View>
          )}
        </WhiteCard>
      </View>
    </Screen>
  );
}

function ObservationRow({ row, last, onPress }: { row: Observation; last: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={observationPeriodLabel(row.kind, row.periodStart)}
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
      }}>
      <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
        {observationPeriodLabel(row.kind, row.periodStart)}
      </Text>
      <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
        {row.mood} · {row.communication} · {row.behaviour}
      </Text>
    </Pressable>
  );
}

