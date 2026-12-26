import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { HandMark, HourMark, KidBody, KidButton, KidDisplay, KidLock, KidScreen, usePx } from '@/features/child-mode/components/kit';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function sentLine(parentName: string) {
  const who = firstWord(parentName);
  if (!who) return "Sent to a grown-up's phone";
  const owner = /s$/i.test(who) ? `${who}'` : `${who}'s`;
  return `Sent to ${owner} phone`;
}

export function YouDidIt() {
  const params = useLocalSearchParams<{ routineId?: string; itemId?: string; date?: string; title?: string; coins?: string; bonus?: string; line?: string }>();
  const coins = Number(one(params.coins) ?? 0);
  const line = one(params.line) ?? one(params.title) ?? '';
  const session = useSession();
  const parent = firstWord(session.me?.profile.name);
  const waiting = coins > 0;
  const next = {
    routineId: one(params.routineId) ?? '',
    itemId: one(params.itemId) ?? '',
    date: one(params.date) ?? '',
    title: one(params.title) ?? '',
    coins: one(params.coins) ?? '0',
    bonus: one(params.bonus) ?? '0',
  };

  return (
    <KidScreen bg="warm" left={<KidLock />} foot={<DoneFoot waiting={waiting} next={next} />}>
      <DoneBody waiting={waiting} coins={coins} line={line} parent={parent} />
    </KidScreen>
  );
}

function DoneFoot({
  waiting,
  next,
}: {
  waiting: boolean;
  next: { routineId: string; itemId: string; date: string; title: string; coins: string; bonus: string };
}) {
  const px = usePx();
  const router = useRouter();
  if (!waiting) return <KidButton label="Back to my day" onPress={() => router.replace('/child/day')} />;
  return (
    <KidButton
      label="A grown-up is here"
      icon={<HandMark size={px(30)} />}
      onPress={() => router.push({ pathname: '/child/grownup', params: next })}
    />
  );
}

function DoneBody({ waiting, coins, line, parent }: { waiting: boolean; coins: number; line: string; parent: string }) {
  const px = usePx();
  return (
    <>
      <Image source={sprite.jump} style={{ width: px(160), height: px(160) }} contentFit="contain" />
      <KidDisplay>You did it!</KidDisplay>
      {line ? <KidBody>{line}</KidBody> : null}
      {waiting ? (
        <>
          <View
            style={{
              marginTop: px(30),
              height: px(68),
              borderRadius: px(34),
              paddingLeft: px(16),
              paddingRight: px(24),
              backgroundColor: '#FFF8EA',
              borderWidth: 2,
              borderColor: '#F4DDA8',
              flexDirection: 'row',
              alignItems: 'center',
              alignSelf: 'center',
              gap: px(14),
            }}>
            <View style={{ flexDirection: 'row' }}>
              {Array.from({ length: Math.min(Math.max(coins, 1), 5) }, (_, index) => (
                <Image key={index} source={sprite.coin} style={{ width: px(32), height: px(32), marginLeft: index ? -px(8) : 0 }} contentFit="contain" />
              ))}
            </View>
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: '#94651A' }}>Coins are waiting</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(8), marginTop: px(16) }}>
            <HourMark size={px(18)} />
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(16), color: '#A79C90' }}>{sentLine(parent)}</Text>
          </View>
        </>
      ) : null}
    </>
  );
}
