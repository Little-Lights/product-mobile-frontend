import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { ApiError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useObservationsBase } from '@/features/care/lib/observations-path';
import {
  observationPeriodLabel,
  removeObservation,
  useObservations,
  useObservationsCache,
} from '@/features/care/stores/observations-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function ObservationDetailScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const base = useObservationsBase();
  const { activeChild, ready } = useSession();
  const query = useObservations();
  const cache = useObservationsCache();
  const record = query.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const row = record?.observations.find((item) => item.id === params.id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(base as Href));

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Observation" childName={name} child={activeChild} onBack={goBack} />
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
        <CarePageHeader title="Observation" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading observation…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record || !row) {
    return (
      <Screen>
        <CarePageHeader title="Observation" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">This observation could not be found.</Text>
      </Screen>
    );
  }

  const checkins = (
    [
      ['Mood', row.mood],
      ['Sleep', row.sleep],
      ['Communication', row.communication],
      ['Meals', row.meals],
      ['Behaviour', row.behaviour],
    ] as const
  ).filter((entry): entry is readonly [(typeof entry)[0], string] => Boolean(entry[1]));

  const remove = async () => {
    try {
      cache(await removeObservation(activeChild.id, row.id));
      toast.show({ title: 'Observation deleted.' });
      router.replace(base as Href);
    } catch (error) {
      toast.show({ title: error instanceof ApiError ? error.message : 'Could not delete the observation.' });
    }
  };

  return (
    <Screen>
      <CarePageHeader
        title={row.kind === 'weekly' ? 'Weekly observation' : 'Daily observation'}
        childName={name}
        child={activeChild}
        onBack={goBack}
        onEdit={record.canEdit ? () => router.push(`${base}/new?kind=${row.kind}&id=${row.id}` as Href) : undefined}
      />

      <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.4, color: parent.color.ink, marginTop: 8 }}>
        {observationPeriodLabel(row.kind, row.periodStart)}
      </Text>
      {row.author ? (
        <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
          Logged by {row.author}
        </Text>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <WhiteCard>
          {checkins.map(([label, value], index) => (
            <Detail key={label} label={label} value={value} last={!row.note && index === checkins.length - 1} />
          ))}
          {row.note ? <Detail label="Note" value={row.note} last /> : null}
        </WhiteCard>
      </View>

      {record.canEdit ? (
        <View style={{ marginTop: 20 }}>
          <Button label="Delete" variant="secondary" onPress={() => void remove()} />
        </View>
      ) : null}
    </Screen>
  );
}

function Detail({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
      }}>
      <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.4, color: parent.color.ink3 }}>{label.toUpperCase()}</Text>
      <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 21, color: parent.color.ink, marginTop: 4 }}>{value}</Text>
    </View>
  );
}
