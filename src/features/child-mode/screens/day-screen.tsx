import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import { postOccurrence } from '@/api/endpoints/routine';
import type { DayItem, DayPlan } from '@/api/schemas';
import { itemArt } from '@/features/today/lib/art';
import {
  Bob,
  CheckMark,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidJar,
  KidLock,
  KidScreen,
  MoreMark,
  OfflineLine,
  PlayMark,
  SunMark,
  MoonMark,
  TalkMark,
  kidInk,
  kidInk2,
  kidInk3,
  usePx,
} from '@/features/child-mode/components/kit';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useCachedDay, useDay, useRefreshDay } from '@/queries/use-day';
import { useCheers } from '@/queries/use-kid';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 11) return { hi: 'Good morning', bg: 'morning' as const, tint: '#FFF0DF', moon: false };
  if (hour < 17) return { hi: 'Hello', bg: 'midday' as const, tint: '#E8F2EC', moon: false };
  return { hi: 'Good evening', bg: 'evening' as const, tint: '#EFEAF7', moon: true };
}

function openItems(plan: DayPlan) {
  const marked = new Set(plan.occurrences.map((row) => row.day_item_id));
  return plan.items.filter((item) => !marked.has(item.id));
}

export function MyDay() {
  const session = useSession();
  const child = session.activeChild;
  const childId = child?.id ?? 0;
  const online = useOnline();
  const day = useDay(childId);
  const cached = useCachedDay(childId);
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const cheers = useCheers(childId, true);
  const hello = greeting();
  const name = firstWord(child?.name);
  const loading = childId > 0 && day.isPending && !plan;
  const failed = childId > 0 && day.isError && !plan;

  return (
    <KidScreen
      bg={hello.bg}
      left={<KidLock />}
      right={<KidJar />}
      scroll
      start
      foot={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <DayLink href="/child/talk" label="Talk" icon={<TalkIcon />} />
          <DayLink href="/child/more" label="More" icon={<MoreIcon />} />
        </View>
      }>
      {!online ? <OfflineLine /> : null}
      <Greeting hi={hello.hi} name={name} moon={hello.moon} />
      {cheers.data && cheers.data.cheers.length > 0 ? <CheerPeek cheerId={cheers.data.cheers[0]?.id ?? 0} /> : null}
      {loading ? <LoadingCard /> : null}
      {failed ? <FailedCard onRetry={() => void day.refetch()} online={online} /> : null}
      {plan && !loading ? <NowCard plan={plan} tint={hello.tint} childId={childId} date={plan.date} /> : null}
    </KidScreen>
  );
}

function Greeting({ hi, name, moon }: { hi: string; name: string; moon: boolean }) {
  const px = usePx();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: px(8), marginTop: px(4) }}>
      {moon ? <MoonMark size={px(22)} /> : <SunMark size={px(22)} />}
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(19), color: kidInk2 }}>
        {name ? `${hi}, ${name}` : hi}
      </Text>
    </View>
  );
}

function TalkIcon() {
  const px = usePx();
  return <TalkMark size={px(26)} />;
}

function MoreIcon() {
  const px = usePx();
  return <MoreMark size={px(24)} />;
}

function DayLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  const router = useRouter();
  return (
    <KidButton2 label={label} icon={icon} onPress={() => router.push(href as Href)} />
  );
}

function CheerPeek({ cheerId }: { cheerId: number }) {
  const px = usePx();
  const router = useRouter();
  if (!cheerId) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="A cheer from a grown-up"
      onPress={() => router.push({ pathname: '/child/from', params: { id: String(cheerId) } })}
      style={{ marginTop: px(14), height: px(56), borderRadius: px(28), backgroundColor: '#FFF8EA', paddingHorizontal: px(18), flexDirection: 'row', alignItems: 'center', gap: px(10) }}>
      <Image source={sprite.star} style={{ width: px(32), height: px(32) }} contentFit="contain" />
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#94651A' }}>A cheer for you</Text>
    </Pressable>
  );
}

function LoadingCard() {
  const px = usePx();
  return <View style={{ marginTop: px(22), height: px(280), width: '100%', borderRadius: px(36), backgroundColor: 'rgba(255,255,255,0.7)' }} />;
}

function FailedCard({ onRetry, online }: { onRetry: () => void; online: boolean }) {
  const px = usePx();
  return (
    <KidCard style={{ marginTop: px(22), padding: px(22), alignItems: 'center' }}>
      <KidDisplay size={32}>Today didn't load</KidDisplay>
      <KidBody size={16}>{online ? 'Check your internet and try again.' : "You're offline."}</KidBody>
      <View style={{ marginTop: px(16), width: '100%' }}>
        <KidButton label="Try again" onPress={onRetry} />
      </View>
    </KidCard>
  );
}

function NowCard({ plan, tint, childId, date }: { plan: DayPlan; tint: string; childId: number; date: string }) {
  const px = usePx();
  const layout = useLayout();
  const router = useRouter();
  const refresh = useRefreshDay(childId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const open = openItems(plan);
  const now = open[0];
  const next = open[1];
  const short = layout.height < 740;
  const art = short ? px(150) : px(200);

  if (!now) {
    return (
      <KidCard style={{ marginTop: px(22), paddingTop: px(26), paddingHorizontal: px(22), paddingBottom: px(22), alignItems: 'center' }}>
        <Image source={sprite.star} style={{ width: px(120), height: px(120) }} contentFit="contain" />
        <KidDisplay size={36}>All done!</KidDisplay>
        <KidBody>Time to play.</KidBody>
        <View style={{ width: '100%', marginTop: px(18) }}>
          <KidButton label="Play" onPress={() => router.push('/child/games' as Href)} />
        </View>
      </KidCard>
    );
  }

  const artTile = itemArt(now.icon);
  const routine = Boolean(now.routine_id);
  const lessonId = now.skill_id ?? 0;

  return (
    <View style={{ width: '100%' }}>
      <KidCard style={{ marginTop: px(18), paddingTop: px(16), paddingHorizontal: px(18), paddingBottom: px(18), alignItems: 'center' }}>
        <Text style={{ alignSelf: 'flex-start', marginLeft: px(4), fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1.2, color: kidInk3 }}>
          NOW
        </Text>
        <View style={{ width: art, height: art, borderRadius: art / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          {artTile.source ? (
            <Image source={artTile.source} style={{ width: art * 0.72, height: art * 0.72 }} contentFit="contain" />
          ) : (
            <Image source={sprite.brush} style={{ width: art * 0.62, height: art * 0.62 }} contentFit="contain" />
          )}
        </View>
        <Text style={{ marginTop: px(12), fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(34), letterSpacing: -0.6, color: kidInk, textAlign: 'center' }}>
          {now.title}
        </Text>
        {problem ? <KidBody size={15}>{problem}</KidBody> : null}
        <View style={{ width: '100%', marginTop: px(16) }}>
          <KidButton
            label={routine ? 'Start' : lessonId ? 'Play' : 'I did it'}
            loading={busy}
            disabled={!childId}
            icon={routine || lessonId ? <PlayMark size={px(26)} /> : <CheckMark size={px(28)} />}
            onPress={() => {
              if (lessonId) {
                router.push({
                  pathname: '/child/lesson',
                  params: { skillId: String(lessonId), title: now.title, itemId: String(now.id), date },
                });
                return;
              }
              if (routine && now.routine_id) {
                router.push({
                  pathname: '/child/routine',
                  params: { routineId: String(now.routine_id), itemId: String(now.id), date, title: now.title },
                });
                return;
              }
              setBusy(true);
              setProblem('');
              void postOccurrence({ child_id: childId, day_item_id: now.id, on_date: date, state: 'DONE' })
                .then(() => refresh())
                .catch((caught: unknown) => {
                  setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
                })
                .finally(() => setBusy(false));
            }}
          />
        </View>
        <Bob style={{ position: 'absolute', right: -px(4), top: -px(36), width: px(72), height: px(72) }}>
          <Image source={sprite.point} style={{ width: px(72), height: px(72), transform: [{ scaleX: -1 }] }} contentFit="contain" />
        </Bob>
      </KidCard>
      {next ? <NextRow item={next} /> : <View style={{ height: px(18) }} />}
    </View>
  );
}

function NextRow({ item }: { item: DayItem }) {
  const px = usePx();
  const art = itemArt(item.icon);
  return (
    <View
      style={{
        marginTop: px(14),
        height: px(60),
        borderRadius: px(30),
        backgroundColor: 'rgba(255,255,255,0.55)',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: px(14),
        paddingRight: px(16),
        gap: px(8),
      }}>
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(12), letterSpacing: 1, color: kidInk3 }}>NEXT</Text>
      {art.source ? <Image source={art.source} style={{ width: px(36), height: px(36) }} contentFit="contain" /> : null}
      <Text style={{ flex: 1, fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: '#6F655C' }} numberOfLines={1}>
        {item.title}
      </Text>
    </View>
  );
}
