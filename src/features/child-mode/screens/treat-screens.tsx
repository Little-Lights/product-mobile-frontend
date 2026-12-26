import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { RewardRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import {
  CheckMark,
  CoinPrice,
  HandMark,
  KidBack,
  KidBody,
  KidButton,
  KidCard,
  KidDisplay,
  KidHoldButton,
  KidLock,
  KidScreen,
  KidTextButton,
  OfflineLine,
  kidInk,
  kidInk2,
  kidInk3,
  usePx,
} from '@/features/child-mode/components/kit';
import { newId } from '@/features/child-mode/lib/hold';
import { rewardArt } from '@/features/child-mode/lib/sprites';
import { useAskTreat, useRewards } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function useReward(rewardId: number) {
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const rewards = useRewards(childId);
  return {
    childId,
    rewards,
    reward: (rewards.data?.rewards ?? []).find((row) => row.id === rewardId) ?? null,
  };
}

export function SwapCoins() {
  const params = useLocalSearchParams<{ rewardId?: string }>();
  const rewardId = Number(one(params.rewardId) ?? 0);
  const router = useRouter();
  const online = useOnline();
  const { childId, rewards, reward } = useReward(rewardId);
  const ask = useAskTreat(childId);
  const [swapId] = useState(() => newId());
  const [problem, setProblem] = useState('');
  const loading = childId > 0 && rewards.isPending && !rewards.data;

  async function swap() {
    if (!reward) return;
    setProblem('');
    try {
      await ask.mutateAsync({ id: swapId, rewardId: reward.id });
      router.replace({ pathname: '/child/ticket', params: { rewardId: String(reward.id) } });
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    }
  }

  return (
    <KidScreen
      bg="warm"
      left={<KidBack />}
      right={<KidLock />}
      scroll
      foot={
        reward ? (
          <>
            <KidHoldButton
              label="Grown-up: hold for yes"
              icon={<HoldHand />}
              disabled={!online}
              loading={ask.isPending}
              onDone={() => void swap()}
            />
            <KidTextButton label="Keep saving" onPress={() => router.back()} />
          </>
        ) : undefined
      }>
      {!online ? <OfflineLine /> : null}
      {loading ? <SwapLoading /> : null}
      {!loading && !reward ? <SwapMissing onRetry={() => void rewards.refetch()} online={online} /> : null}
      {reward ? <SwapBody reward={reward} /> : null}
      {problem ? <KidBody size={16}>{problem}</KidBody> : null}
    </KidScreen>
  );
}

function HoldHand() {
  const px = usePx();
  return <HandMark size={px(30)} color="#4A300A" />;
}

function SwapLoading() {
  const px = usePx();
  return <View style={{ width: px(220), height: px(220), borderRadius: px(56), backgroundColor: 'rgba(255,255,255,0.65)' }} />;
}

function SwapMissing({ online, onRetry }: { online: boolean; onRetry: () => void }) {
  const px = usePx();
  return (
    <KidCard style={{ padding: px(22), alignItems: 'center' }}>
      <KidDisplay size={30}>That treat didn't load</KidDisplay>
      <KidBody size={17}>{online ? 'Check your internet and try again.' : "You're offline."}</KidBody>
      <View style={{ marginTop: px(16), width: '100%' }}>
        <KidButton label="Try again" onPress={onRetry} />
      </View>
    </KidCard>
  );
}

function SwapBody({ reward }: { reward: RewardRead }) {
  const px = usePx();
  const art = reward.pic ? rewardArt[reward.pic] : undefined;
  return (
    <>
      <KidCard style={{ width: px(220), height: px(220), borderRadius: px(56), alignItems: 'center', justifyContent: 'center' }}>
        {art ? <Image source={art} style={{ width: px(184), height: px(184) }} contentFit="contain" /> : null}
      </KidCard>
      <Text
        accessibilityRole="header"
        style={{
          marginTop: px(28),
          fontFamily: fontFamily.nunito,
          fontWeight: '900',
          fontSize: px(34),
          lineHeight: px(34) * 1.08,
          letterSpacing: -0.7,
          color: kidInk,
          textAlign: 'center',
        }}>
        {`Swap for ${reward.name.toLowerCase()}?`}
      </Text>
      <View
        style={{
          marginTop: px(20),
          height: px(60),
          borderRadius: px(30),
          paddingHorizontal: px(20),
          backgroundColor: '#FFF8EA',
          borderWidth: 2,
          borderColor: '#F4DDA8',
          flexDirection: 'row',
          alignItems: 'center',
        }}>
        <CoinPrice count={reward.cost} size={px(34)} />
      </View>
      <Text style={{ marginTop: px(18), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(19), color: kidInk2, textAlign: 'center' }}>
        A grown-up says yes.
      </Text>
    </>
  );
}

export function TreatTicket() {
  const params = useLocalSearchParams<{ rewardId?: string }>();
  const rewardId = Number(one(params.rewardId) ?? 0);
  const router = useRouter();
  const online = useOnline();
  const { rewards, reward } = useReward(rewardId);
  const loading = rewards.isPending && !rewards.data;

  return (
    <KidScreen
      bg="warm"
      left={<KidLock />}
      scroll
      foot={<KidButton label="Yay!" onPress={() => router.replace('/child/day')} />}>
      {!online ? <OfflineLine /> : null}
      {loading ? <TicketLoading /> : null}
      {!loading && reward ? <TicketBody reward={reward} /> : null}
      {!loading && !reward ? <KidDisplay size={34}>Your treat is on its way!</KidDisplay> : null}
    </KidScreen>
  );
}

function TicketLoading() {
  const px = usePx();
  return <View style={{ width: '100%', height: px(180), borderRadius: px(36), backgroundColor: 'rgba(255,255,255,0.65)' }} />;
}

function TicketBody({ reward }: { reward: RewardRead }) {
  const px = usePx();
  const art = reward.pic ? rewardArt[reward.pic] : undefined;
  const who = firstWord(reward.giver_label) || '';
  return (
    <>
      <KidDisplay size={44}>{`${reward.name}\ntonight!`}</KidDisplay>
      <KidCard
        style={{
          marginTop: px(30),
          padding: px(18),
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(18),
          transform: [{ rotate: '-2deg' }],
        }}>
        <View style={{ width: px(124), height: px(124), borderRadius: px(30), backgroundColor: '#FFF3D6', alignItems: 'center', justifyContent: 'center' }}>
          {art ? <Image source={art} style={{ width: px(108), height: px(108) }} contentFit="contain" /> : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(15), letterSpacing: 0.9, color: kidInk3 }}>MY TREAT</Text>
          <Text style={{ marginTop: px(6), fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(28), color: kidInk }} numberOfLines={2}>
            {reward.name}
          </Text>
          {who ? (
            <Text style={{ marginTop: px(4), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(19), color: kidInk2 }}>{`with ${who}`}</Text>
          ) : null}
        </View>
      </KidCard>
      {who ? (
        <View
          style={{
            marginTop: px(26),
            height: px(48),
            borderRadius: px(24),
            paddingLeft: px(6),
            paddingRight: px(10),
            backgroundColor: '#FFFFFF',
            borderWidth: 1.5,
            borderColor: '#EEE6DA',
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(8),
          }}>
          <Avatar name={who} size={px(36)} />
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk2 }}>{`${who} knows`}</Text>
          <View style={{ width: px(26), height: px(26), borderRadius: px(13), backgroundColor: '#3A9E86', alignItems: 'center', justifyContent: 'center' }}>
            <CheckMark size={px(16)} />
          </View>
        </View>
      ) : null}
    </>
  );
}
