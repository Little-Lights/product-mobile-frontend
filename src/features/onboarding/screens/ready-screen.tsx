import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

import { getChild } from '@/api/endpoints/children';
import { listSchedule } from '@/api/endpoints/learning';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import {
  listLine,
  talkSummary,
  wordsFor,
} from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import {
  LoadingSetup,
  NeedChild,
  SetupScreen,
  childLabel,
  familyHref,
  leave,
  practiceHref,
  todayHref,
} from '@/features/onboarding/components/setup-chrome';

export function ReadyScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, practiceHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <ReadyBody childId={session.activeChild.id} />;
}

function ReadyBody({ childId }: { childId: number }) {
  const router = useRouter();
  const online = useOnline();
  const layout = useLayout();
  const childQuery = useQuery({
    queryKey: keys.child(childId),
    queryFn: ({ signal }) => getChild(childId, signal),
  });
  const scheduleQuery = useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
  });
  const child = childQuery.data;
  const scheduleWaiting = !scheduleQuery.data && scheduleQuery.isFetching && !scheduleQuery.isError;
  if (!child && (childQuery.isLoading || childQuery.isFetching)) {
    return (
      <Screen column="onboarding">
        <SkeletonRows rows={3} />
      </Screen>
    );
  }
  if (!child) {
    return (
      <SetupScreen onBack={() => leave(router, practiceHref)}>
        {!online ? <OfflineBanner onRetry={() => void childQuery.refetch()} /> : null}
        <ErrorState
          title="This didn't load"
          body={childQuery.error instanceof ApiError ? childQuery.error.message : messageFor('internal_error')}
          onRetry={() => void childQuery.refetch()}
        />
      </SetupScreen>
    );
  }
  if (scheduleWaiting) {
    return (
      <Screen column="onboarding">
        <SkeletonRows rows={3} />
      </Screen>
    );
  }

  const name = childLabel(child);
  const words = wordsFor(child.pronouns, name);
  const titles = (scheduleQuery.data?.schedule ?? [])
    .map((item) => item.skill_title?.trim() ?? '')
    .filter((title) => title.length > 0);
  const loves = (child.loves ?? []).filter((item): item is string => !!item);
  const talks = talkSummary(
    (child.communication ?? []).filter((item): item is string => !!item),
    child.communication_note,
  );
  const rows: [string, string][] = [];
  if (titles.length) rows.push(['Practising', listLine(titles)]);
  if (loves.length) rows.push(['Loves', listLine(loves)]);
  if (talks.length) rows.push(['Talks with', listLine(talks)]);
  const first = titles[0];
  const spaceTitle = name === 'your child' ? "Your child's space" : `${name}'s space`;

  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ gap: 10 }}>
          <Button label="Go to Today" onPress={() => router.replace(todayHref)} />
          <Button label="Invite family" variant="secondary" icon="add-person" onPress={() => router.push(familyHref)} />
        </View>
      }>
      {!online ? <OfflineBanner onRetry={() => void scheduleQuery.refetch()} /> : null}
      <View style={{ alignItems: 'center' }}>
        <ReadyMark name={child.name} uri={child.avatar_url} />
        <Text
          accessibilityRole="header"
          style={{
            textAlign: 'center',
            marginTop: 22,
            fontFamily: fontFamily.geist600,
            fontSize: layout.s(32),
            lineHeight: layout.s(38),
            letterSpacing: -1,
            color: parent.color.ink,
          }}>
          {spaceTitle}
          {'\n'}is{' '}
          <Text
            style={{
              fontFamily: fontFamily.serifItalic,
              fontSize: layout.s(40),
              lineHeight: layout.s(44),
              letterSpacing: -0.4,
              color: parent.color.ink,
            }}>
            ready
          </Text>
        </Text>
        {first ? (
          <Text variant="onbSub" style={{ textAlign: 'center', maxWidth: 310, marginTop: 8 }}>
            {words.cap} first practice,{' '}
            <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 23, color: parent.color.ink }}>{first}</Text>
            , is waiting for you in Today.
          </Text>
        ) : null}
        {scheduleQuery.isError ? (
          <View style={{ width: '100%', marginTop: 16 }}>
            <ErrorState
              title="Lessons didn't load"
              body={isOffline(scheduleQuery.error) || !online ? messageFor('offline') : undefined}
              onRetry={() => void scheduleQuery.refetch()}
            />
          </View>
        ) : null}
        {rows.length ? (
          <View
            style={{
              width: '100%',
              marginTop: 26,
              paddingVertical: 2,
              paddingHorizontal: 16,
              backgroundColor: parent.color.surface,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: parent.color.border,
              ...shadow('e1'),
            }}>
            {rows.map(([label, value], index) => (
              <View
                key={label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  paddingVertical: 12,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: parent.color.border,
                }}>
                <Text style={{ width: 104, fontFamily: fontFamily.geist400, fontSize: 14, lineHeight: 20, color: parent.color.ink3 }}>
                  {label}
                </Text>
                <Text style={{ flex: 1, fontFamily: fontFamily.geist500, fontSize: 14, lineHeight: 20, color: parent.color.ink }}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function ReadyMark({ name, uri }: { name: string; uri?: string | null }) {
  const size = 180;
  const radius = 84;
  const center = 90;
  const length = 2 * Math.PI * radius;
  return (
    <View style={{ width: size, height: size, marginTop: 28 }}>
      <Svg width={280} height={280} style={{ position: 'absolute', left: -50, top: -50 }} pointerEvents="none">
        <Defs>
          <RadialGradient id="readyGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#F5C66B" stopOpacity={0.45} />
            <Stop offset="0.68" stopColor="#F5C66B" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={140} cy={140} r={140} fill="url(#readyGlow)" />
      </Svg>
      <View style={{ position: 'absolute', left: 20, top: 20 }}>
        <Avatar name={name} uri={uri} size={140} />
      </View>
      <Svg width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id="readyRing" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8FE3C3" />
            <Stop offset="0.35" stopColor="#8CC8F0" />
            <Stop offset="0.7" stopColor="#EE8FB0" />
            <Stop offset="1" stopColor="#F5C66B" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="url(#readyRing)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${length * 0.86} ${length}`}
          transform={`rotate(118 ${center} ${center})`}
        />
        <Circle cx={166} cy={125} r={5.5} fill="#FFF3D1" stroke="#F5C66B" strokeWidth={2} />
      </Svg>
    </View>
  );
}
