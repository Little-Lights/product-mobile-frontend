import { useState } from 'react';
import { Pressable, View, type DimensionValue } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { RewardRead } from '@/api/schemas';
import {
  BagMark,
  Bob,
  KidBack,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidHome,
  KidLock,
  KidScreen,
  KidTile,
  KidTitle,
  OfflineLine,
  TargetMark,
  kidInk,
  kidInk2,
  usePx,
} from '@/features/child-mode/components/kit';
import { CoinJar } from '@/features/child-mode/components/jar';
import { rewardArt, sprite } from '@/features/child-mode/lib/sprites';
import { useJar, useRewards, useSetGoal } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

function jarLine(coins: number, cost: number) {
  const full = cost > 0 ? coins / cost : 0;
  if (cost > 0 && full >= 1) return 'Your jar is full! Ask a grown-up.';
  if (full >= 0.75) return 'Nearly there!';
  if (full >= 0.4) return 'Filling up nicely.';
  return 'Every routine adds coins.';
}

export function MyCoinJar() {
  const router = useRouter();
  const online = useOnline();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const jar = useJar(childId);
  const coins = jar.data?.coins ?? 0;
  const goal = jar.data?.goal ?? null;
  const loading = childId > 0 && jar.isPending && !jar.data;
  const failed = childId > 0 && jar.isError && !jar.data;

  return (
    <KidScreen
      left={<KidHome />}
      center={<KidTitle>My coin jar</KidTitle>}
      right={<KidLock />}
      scroll
      foot={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <KidButton2 label="Shop" icon={<ShopIcon />} onPress={() => router.push('/child/shop' as Href)} />
          <View style={{ flex: 1 }}>
            <KidButton label="My goal" small icon={<GoalIcon />} onPress={() => router.push('/child/goals' as Href)} />
          </View>
        </View>
      }>
      {!online ? <OfflineLine /> : null}
      {loading ? <JarLoading /> : null}
      {failed ? <JarFailed online={online} onRetry={() => void jar.refetch()} /> : null}
      {!loading && !failed ? <JarBody coins={coins} goal={goal} /> : null}
    </KidScreen>
  );
}

function ShopIcon() {
  const px = usePx();
  return <BagMark size={px(26)} />;
}

function GoalIcon() {
  const px = usePx();
  return <TargetMark size={px(26)} />;
}

function JarLoading() {
  const px = usePx();
  return <View style={{ width: px(250), height: px(334), borderRadius: px(36), backgroundColor: 'rgba(255,255,255,0.6)' }} />;
}

function JarFailed({ online, onRetry }: { online: boolean; onRetry: () => void }) {
  const px = usePx();
  return (
    <KidCard style={{ padding: px(22), alignItems: 'center' }}>
      <KidDisplay size={30}>Your jar didn't load</KidDisplay>
      <KidBody size={17}>{online ? 'Check your internet and try again.' : "You're offline."}</KidBody>
      <View style={{ marginTop: px(16), width: '100%' }}>
        <KidButton label="Try again" onPress={onRetry} />
      </View>
    </KidCard>
  );
}

function JarBody({ coins, goal }: { coins: number; goal: RewardRead | null }) {
  const px = usePx();
  const router = useRouter();
  const art = goal?.pic ? rewardArt[goal.pic] : undefined;
  const width = px(250);
  return (
    <>
      {goal ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Saving for ${goal.name}`}
          onPress={() => router.push('/child/goals' as Href)}
          style={{
            height: px(64),
            borderRadius: px(32),
            backgroundColor: '#FFFFFF',
            borderWidth: 1.5,
            borderColor: '#EEE6DA',
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(8),
            paddingLeft: px(6),
            paddingRight: px(22),
          }}>
          {art ? <Image source={art} style={{ width: px(46), height: px(46) }} contentFit="contain" /> : null}
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk2 }} numberOfLines={1}>
            {`Saving for ${goal.name}`}
          </Text>
        </Pressable>
      ) : null}
      <View style={{ marginTop: px(26), width, height: Math.round((width * 4) / 3) }}>
        <CoinJar width={width} coins={coins} cost={goal?.cost ?? 0} goalArt={art} tagSize={px(56)} />
        <Bob style={{ position: 'absolute', right: -px(66), bottom: -px(6), width: px(104), height: px(104) }}>
          <Image source={sprite.coinPip} style={{ width: px(104), height: px(104) }} contentFit="contain" />
        </Bob>
      </View>
      <Text
        style={{
          marginTop: px(18),
          fontFamily: fontFamily.nunito,
          fontWeight: '700',
          fontSize: px(21),
          color: kidInk2,
          textAlign: 'center',
        }}>
        {jarLine(coins, goal?.cost ?? 0)}
      </Text>
    </>
  );
}

export function MyGoal() {
  const router = useRouter();
  const online = useOnline();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const rewards = useRewards(childId);
  const jar = useJar(childId);
  const setGoal = useSetGoal(childId);
  const rows = (rewards.data?.rewards ?? []).filter((row) => row.active !== false);
  const coins = jar.data?.coins ?? rewards.data?.jar?.coins ?? 0;
  const [picked, setPicked] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const chosen = picked ?? jar.data?.goal_reward_id ?? null;
  const loading = childId > 0 && rewards.isPending && !rewards.data;
  const failed = childId > 0 && rewards.isError && !rewards.data;

  async function save() {
    if (chosen == null) return;
    setProblem('');
    try {
      await setGoal.mutateAsync(chosen);
      router.back();
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    }
  }

  return (
    <KidScreen
      left={<KidBack />}
      right={<KidLock />}
      scroll
      start
      foot={
        rows.length > 0 ? (
          <KidButton
            label="Save for this"
            icon={<SaveGoalIcon />}
            disabled={chosen == null || !online}
            loading={setGoal.isPending}
            onPress={() => void save()}
          />
        ) : undefined
      }>
      {!online ? <OfflineLine /> : null}
      <GoalTitle />
      {loading ? <GoalLoading /> : null}
      {failed ? <GoalFailed online={online} onRetry={() => void rewards.refetch()} /> : null}
      {!loading && !failed && rows.length === 0 ? <NoGoals /> : null}
      {!loading && !failed && rows.length > 0 ? (
        <GoalGrid rows={rows} coins={coins} chosen={chosen} onPick={setPicked} />
      ) : null}
      {problem ? <KidBody size={16}>{problem}</KidBody> : null}
    </KidScreen>
  );
}

function SaveGoalIcon() {
  const px = usePx();
  return <TargetMark size={px(30)} />;
}

function GoalTitle() {
  const px = usePx();
  return (
    <Text
      accessibilityRole="header"
      style={{
        marginBottom: px(22),
        fontFamily: fontFamily.nunito,
        fontWeight: '900',
        fontSize: px(30),
        lineHeight: px(30) * 1.08,
        letterSpacing: -0.6,
        color: kidInk,
        textAlign: 'center',
      }}>
      {'What are you\nsaving for?'}
    </Text>
  );
}

function GoalLoading() {
  const px = usePx();
  return (
    <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(16) }}>
      {Array.from({ length: 4 }, (_, index) => (
        <View key={index} style={{ width: '47%', flexGrow: 1, height: px(200), borderRadius: px(30), backgroundColor: 'rgba(255,255,255,0.65)' }} />
      ))}
    </View>
  );
}

function GoalFailed({ online, onRetry }: { online: boolean; onRetry: () => void }) {
  const px = usePx();
  return (
    <KidCard style={{ padding: px(22), alignItems: 'center' }}>
      <KidDisplay size={30}>Your goals didn't load</KidDisplay>
      <KidBody size={17}>{online ? 'Check your internet and try again.' : "You're offline."}</KidBody>
      <View style={{ marginTop: px(16), width: '100%' }}>
        <KidButton label="Try again" onPress={onRetry} />
      </View>
    </KidCard>
  );
}

function NoGoals() {
  const px = usePx();
  return (
    <KidCard style={{ padding: px(24), alignItems: 'center' }}>
      <Image source={sprite.star} style={{ width: px(96), height: px(96) }} contentFit="contain" />
      <KidBody size={19}>A grown-up adds treats you can save for.</KidBody>
    </KidCard>
  );
}

function GoalGrid({
  rows,
  coins,
  chosen,
  onPick,
}: {
  rows: RewardRead[];
  coins: number;
  chosen: number | null;
  onPick: (id: number) => void;
}) {
  const px = usePx();
  return (
    <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(16) }}>
      {rows.map((row) => {
        const art = row.pic ? rewardArt[row.pic] : undefined;
        return (
          <KidTile
            key={row.id}
            label={row.name}
            selected={row.id === chosen}
            onPress={() => onPick(row.id)}
            style={{ width: '47%', flexGrow: 1, height: px(200) }}>
            {art ? <Image source={art} style={{ width: px(104), height: px(104) }} contentFit="contain" /> : null}
            <Text
              style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(21), lineHeight: px(21) * 1.1, color: kidInk, textAlign: 'center' }}
              numberOfLines={2}>
              {row.name}
            </Text>
            <SaveBar fraction={row.cost > 0 ? coins / row.cost : 0} width={px(100)} />
          </KidTile>
        );
      })}
    </View>
  );
}

export function SaveBar({ fraction, width = '100%', height }: { fraction: number; width?: DimensionValue; height?: number }) {
  const px = usePx();
  const filled = Math.min(100, Math.max(0, Math.round(fraction * 100)));
  return (
    <View style={{ width, height: height ?? px(12), borderRadius: 99, backgroundColor: '#EFE7DC', overflow: 'hidden' }}>
      <View style={{ width: `${filled}%`, height: '100%', borderRadius: 99, backgroundColor: '#F2B544' }} />
    </View>
  );
}
