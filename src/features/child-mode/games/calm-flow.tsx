import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  CloseMark,
  KidBack,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidHome,
  KidJar,
  KidLock,
  KidSay,
  KidScreen,
  KidTextButton,
  KidTile,
  KidTitle,
  MoonMark,
  PlayMark,
  ReplayMark,
  SunMark,
  kidInk,
  usePx,
} from '@/features/child-mode/components/kit';
import { helpArt } from '@/features/care/lib/calm-plan-art';
import { pipHelps, useCalmPlan } from '@/features/care/stores/calm-plan-store';
import { sprite, type SpriteName } from '@/features/child-mode/lib/sprites';
import { photo } from '@/features/child-mode/lib/sprites';
import { itemArt } from '@/features/today/lib/art';
import { useCachedDay, useDay } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const feelings: { id: SpriteName; label: string }[] = [
  { id: 'happy', label: 'Happy' },
  { id: 'sad', label: 'Sad' },
  { id: 'cross', label: 'Cross' },
  { id: 'worried', label: 'Worried' },
  { id: 'tired', label: 'Tired' },
  { id: 'excited', label: 'Excited' },
];

export function MoreMenu() {
  return (
    <KidScreen left={<KidHome />} center={<KidTitle>More</KidTitle>} right={<KidLock />} scroll start foot={<GoodnightLink />}>
      <MoreGrid />
    </KidScreen>
  );
}

function GoodnightLink() {
  const router = useRouter();
  return <KidTextButton label="Goodnight" onPress={() => router.push('/child/goodnight' as Href)} />;
}

function MoreGrid() {
  const px = usePx();
  const router = useRouter();
  const tiles: { label: string; art: SpriteName; bg: string; href?: string }[] = [
    { label: 'Feelings', art: 'happy', bg: '#FFF3D9', href: '/child/feelings' },
    { label: 'Play', art: 'trike', bg: '#E9F1F6', href: '/child/games' },
    { label: 'Games', art: 'star', bg: '#FFF3D6', href: '/child/game' },
    { label: 'Pip’s room', art: 'hut', bg: '#F7EEE4', href: '/child/room' },
    { label: 'Stickers', art: 'book', bg: '#F3EEF8', href: '/child/stickers' },
  ];
  return (
    <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(14) }}>
      {tiles.map((tile) => (
        <KidTile
          key={tile.label}
          label={tile.label}
          onPress={tile.href ? () => router.push(tile.href as Href) : undefined}
          style={{ width: '47%', flexGrow: 1, height: px(180) }}>
          <View style={{ width: px(110), height: px(110), borderRadius: px(55), backgroundColor: tile.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Image source={sprite[tile.art]} style={{ width: px(86), height: px(86) }} contentFit="contain" />
          </View>
          <Text style={{ marginTop: px(6), fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk }}>{tile.label}</Text>
        </KidTile>
      ))}
    </View>
  );
}

export function Feelings() {
  const router = useRouter();
  return (
    <KidScreen
      bg="feel"
      left={<KidHome />}
      center={<KidTitle size={26}>How do you feel?</KidTitle>}
      right={<KidSay text="How do you feel?" />}
      scroll
      start>
      <FeelGrid
        onPick={(id) => {
          router.push({ pathname: '/child/calm', params: { feel: id } });
        }}
      />
    </KidScreen>
  );
}

function FeelGrid({ onPick }: { onPick: (id: SpriteName) => void }) {
  const px = usePx();
  return (
    <>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12) }}>
        {feelings.map((feel) => (
          <KidTile key={feel.id} label={feel.label} onPress={() => onPick(feel.id)} style={{ width: '47%', flexGrow: 1, height: px(148) }}>
            <Image source={sprite[feel.id]} style={{ width: px(88), height: px(88) }} contentFit="contain" />
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk }}>{feel.label}</Text>
          </KidTile>
        ))}
      </View>
      <View style={{ marginTop: px(16) }}>
        <KidBody size={17}>Every feeling is okay.</KidBody>
      </View>
    </>
  );
}

export function CalmDown() {
  const params = useLocalSearchParams<{ feel?: string }>();
  const id = (one(params.feel) ?? 'cross') as SpriteName;
  const feel = feelings.find((item) => item.id === id) ?? feelings[2];
  return (
    <KidScreen bg="feel" left={<KidBack to="/child/feelings" />} right={<KidLock />} scroll start>
      {feel ? <CalmBody label={feel.label} art={feel.id} /> : null}
    </KidScreen>
  );
}

function CalmBody({ label, art }: { label: string; art: SpriteName }) {
  const px = usePx();
  const router = useRouter();
  const plan = useCalmPlan();
  const helps = pipHelps(plan.data);
  return (
    <>
      <View style={{ width: px(110), height: px(110), borderRadius: px(55), backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <Image source={sprite[art]} style={{ width: px(92), height: px(92) }} contentFit="contain" />
      </View>
      <KidDisplay size={30}>{`You feel ${label.toLowerCase()}.`}</KidDisplay>
      <KidBody>That's okay. Let's try this.</KidBody>
      {helps.length ? (
        <View style={{ width: '100%', marginTop: px(16), gap: px(10) }}>
          {helps.map((item) => (
            <KidTile
              key={item.id}
              label={item.title}
              onPress={() =>
                item.icon === 'breathe' || /breath/i.test(item.title)
                  ? router.push('/child/breathe' as Href)
                  : router.replace('/child/day')
              }
              style={{ width: '100%', minHeight: px(78), flexDirection: 'row', gap: 10, paddingHorizontal: px(12) }}>
              <Image source={helpArt(item.icon, item.title)} style={{ width: px(42), height: px(42) }} contentFit="contain" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: kidInk }}>{item.title}</Text>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(13), color: '#867B70' }}>{item.childCaption}</Text>
              </View>
            </KidTile>
          ))}
        </View>
      ) : (
        <>
          <KidCard style={{ marginTop: px(16), overflow: 'hidden' }}>
            <PressableBreathe />
          </KidCard>
          <View style={{ width: '100%', flexDirection: 'row', gap: px(12), marginTop: px(12) }}>
            <KidTile label="Ear muffs" onPress={() => router.replace('/child/day')} style={{ flex: 1, height: px(78), flexDirection: 'row', gap: 6 }}>
              <Image source={sprite.muffs} style={{ width: px(42), height: px(42) }} contentFit="contain" />
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(15), color: kidInk }}>Ear muffs</Text>
            </KidTile>
            <KidTile label="Quiet spot" onPress={() => router.replace('/child/day')} style={{ flex: 1, height: px(78), flexDirection: 'row', gap: 6 }}>
              <Image source={sprite.break} style={{ width: px(42), height: px(42) }} contentFit="contain" />
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(15), color: kidInk }}>Quiet spot</Text>
            </KidTile>
          </View>
        </>
      )}
      <View style={{ width: '100%', marginTop: px(12) }}>
        <KidButton2 label="Picture timer" onPress={() => router.push('/child/timer' as Href)} />
      </View>
    </>
  );
}

function PressableBreathe() {
  const px = usePx();
  const router = useRouter();
  return (
    <KidTile label="Breathe with Pip" onPress={() => router.push('/child/breathe' as Href)} style={{ width: '100%', borderRadius: px(36) }}>
      <Image source={photo.breathe} style={{ width: '100%', height: px(150) }} contentFit="cover" />
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: px(12), paddingHorizontal: px(16) }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), color: kidInk }}>Breathe with Pip</Text>
        <View style={{ width: px(56), height: px(56), borderRadius: px(28), backgroundColor: '#5E8FD0', alignItems: 'center', justifyContent: 'center' }}>
          <PlayMark size={px(24)} />
        </View>
      </View>
    </KidTile>
  );
}

export function Breathe() {
  const [run, setRun] = useState(0);
  return (
    <KidScreen bg="breathe" left={<CloseBreathe />} foot={<BreatheFoot onAgain={() => setRun((value) => value + 1)} />}>
      <BreatheBody run={run} />
    </KidScreen>
  );
}

function CloseBreathe() {
  const px = usePx();
  const router = useRouter();
  return (
    <KidTile label="Close" onPress={() => router.back()} style={{ width: px(64), height: px(64), borderRadius: px(32) }}>
      <CloseMark size={px(22)} />
    </KidTile>
  );
}

function BreatheFoot({ onAgain }: { onAgain: () => void }) {
  const router = useRouter();
  const px = usePx();
  return (
    <View style={{ flexDirection: 'row', gap: px(12) }}>
      <KidButton2 label="Again" icon={<AgainIcon />} onPress={onAgain} />
      <View style={{ flex: 1.4 }}>
        <KidButton label="I feel better" tone="calm" onPress={() => router.replace('/child/day')} />
      </View>
    </View>
  );
}

function AgainIcon() {
  const px = usePx();
  return <ReplayMark size={px(22)} />;
}

function BreatheBody({ run }: { run: number }) {
  const px = usePx();
  const reduced = useReducedMotion();
  const [inn, setInn] = useState(true);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    let alive = true;
    let breathingIn = true;
    const cycle = () => {
      if (!alive) return;
      setInn(breathingIn);
      scale.value = withTiming(breathingIn ? 1 : 0.76, { duration: 4000 });
      breathingIn = !breathingIn;
      setTimeout(cycle, 4200);
    };
    cycle();
    return () => {
      alive = false;
    };
  }, [reduced, run, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <>
      <KidDisplay size={36}>{inn ? 'Smell the flower' : 'Blow it out'}</KidDisplay>
      <KidBody size={20}>{inn ? 'Breathe in slowly…' : 'Breathe out slowly…'}</KidBody>
      <View style={{ width: px(240), height: px(240), marginTop: px(20), alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', width: px(220), height: px(220), borderRadius: px(110), backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: px(5), borderColor: '#A9C3EA' }, anim]} />
        <Image source={inn ? sprite.flower : sprite.star} style={{ width: px(110), height: px(110) }} contentFit="contain" />
      </View>
    </>
  );
}

function useNextItemTitle(paramNext?: string) {
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const online = useOnline();
  const day = useDay(childId);
  const cached = useCachedDay(childId);
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const marked = new Set((plan?.occurrences ?? []).map((row) => row.day_item_id));
  const open = (plan?.items ?? []).filter((item) => !marked.has(item.id));
  const nextItem = open[0] ?? plan?.items.find((item) => item.id === plan.up_next_id);
  const title = paramNext?.trim() || nextItem?.title?.trim() || 'Next up';
  const art = nextItem ? itemArt(nextItem.icon).source : null;
  return { title, art };
}

export function PictureTimer() {
  const params = useLocalSearchParams<{ seconds?: string; next?: string }>();
  const total = Number(one(params.seconds) ?? 120);
  const next = useNextItemTitle(one(params.next));
  return (
    <KidScreen left={<KidHome />} right={<KidLock />}>
      <TimerBody
        key={String(Number.isFinite(total) && total > 0 ? total : 120)}
        total={Number.isFinite(total) && total > 0 ? total : 120}
        nextTitle={next.title}
        nextArt={next.art}
      />
    </KidScreen>
  );
}

function TimerBody({
  total,
  nextTitle,
  nextArt,
}: {
  total: number;
  nextTitle: string;
  nextArt: ReturnType<typeof itemArt>['source'];
}) {
  const px = usePx();
  const router = useRouter();
  const [left, setLeft] = useState(total);
  useEffect(() => {
    const id = setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          clearInterval(id);
          setTimeout(
            () => router.replace({ pathname: '/child/bath', params: { next: nextTitle } }),
            0,
          );
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [nextTitle, router]);
  const size = px(250);
  return (
    <>
      <KidDisplay size={32}>A little more play</KidDisplay>
      <View style={{ width: size, height: size, marginTop: px(20), borderRadius: size / 2, backgroundColor: '#F1EAE0', alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Pie fraction={left / total} size={size} />
        </Svg>
        <View style={{ width: size - px(56), height: size - px(56), borderRadius: size, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={sprite.trike} style={{ width: px(130), height: px(130) }} contentFit="contain" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(10), marginTop: px(22) }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: '#B3A99D' }}>THEN</Text>
        <View style={{ height: px(56), maxWidth: px(260), borderRadius: px(28), backgroundColor: '#FFFFFF', paddingHorizontal: px(14), flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Image source={nextArt ?? sprite.star} style={{ width: px(38), height: px(38) }} contentFit="contain" />
          <Text numberOfLines={1} style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk, flexShrink: 1 }}>
            {nextTitle}
          </Text>
        </View>
      </View>
    </>
  );
}

function Pie({ fraction, size }: { fraction: number; size: number }) {
  const r = size / 2;
  const f = Math.max(0, Math.min(1, fraction));
  if (f <= 0) return null;
  if (f >= 0.999) return <Circle cx={r} cy={r} r={r} fill="#F2B544" />;
  const angle = f * Math.PI * 2;
  const x = r + Math.sin(angle) * r;
  const y = r - Math.cos(angle) * r;
  const large = angle > Math.PI ? 1 : 0;
  const d = `M ${r} ${r} L ${r} 0 A ${r} ${r} 0 ${large} 1 ${x} ${y} Z`;
  return <Path d={d} fill="#F2B544" />;
}

export function TimerDone() {
  const params = useLocalSearchParams<{ next?: string }>();
  const next = useNextItemTitle(one(params.next));
  return (
    <KidScreen
      left={<KidHome />}
      right={<KidLock />}
      foot={
        <BathActions nextTitle={next.title} />
      }>
      <BathBody nextTitle={next.title} nextArt={next.art} />
    </KidScreen>
  );
}

function BathActions({ nextTitle }: { nextTitle: string }) {
  const router = useRouter();
  return (
    <>
      <KidButton label="Okay, let's go" onPress={() => router.replace('/child/day')} />
      <KidTextButton
        label="One more minute"
        onPress={() => router.replace({ pathname: '/child/timer', params: { seconds: '60', next: nextTitle } })}
      />
    </>
  );
}

function BathBody({
  nextTitle,
  nextArt,
}: {
  nextTitle: string;
  nextArt: ReturnType<typeof itemArt>['source'];
}) {
  const px = usePx();
  const heading = nextTitle === 'Next up' ? "Time for what's next!" : `Time for ${nextTitle}!`;
  return (
    <>
      <KidDisplay size={40}>{heading}</KidDisplay>
      <KidCard style={{ width: px(200), height: px(200), borderRadius: px(48), alignItems: 'center', justifyContent: 'center', marginTop: px(20) }}>
        <Image source={nextArt ?? sprite.star} style={{ width: px(150), height: px(150) }} contentFit="contain" />
      </KidCard>
      <KidBody>Let's go together.</KidBody>
    </>
  );
}

export function Goodnight() {
  const session = useSession();
  const child = session.activeChild;
  const childId = child?.id ?? 0;
  const day = useDay(childId);
  const cached = useCachedDay(childId);
  const online = useOnline();
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const name = firstWord(child?.name);
  const done = (plan?.occurrences ?? []).filter((row) => row.state === 'DONE').map((row) => plan?.items.find((item) => item.id === row.day_item_id)).filter((item) => item != null);
  return (
    <KidScreen bg="night" left={<KidLock />} foot={<LongSleep />} scroll>
      {day.isPending && !plan ? <KidBody>Loading today.</KidBody> : null}
      {day.isError && !plan ? <KidBody>{online ? "Today didn't load." : "You're offline."}</KidBody> : null}
      <NightBody name={name} titles={done.slice(0, 6).map((item) => ({ title: item.title, icon: item.icon, self: plan?.occurrences.find((row) => row.day_item_id === item.id)?.help === 'HIMSELF' }))} />
    </KidScreen>
  );
}

function LongSleep() {
  const router = useRouter();
  return <KidButton label="Long sleep" onPress={() => router.push('/child/sleep' as Href)} />;
}

function NightBody({ name, titles }: { name: string; titles: { title: string; icon: string | null | undefined; self: boolean }[] }) {
  const px = usePx();
  return (
    <>
      <MoonMark size={px(40)} />
      <KidDisplay size={40}>{name ? `Goodnight,\n${name}` : 'Goodnight'}</KidDisplay>
      <Image source={sprite.sleepy} style={{ width: px(170), height: px(170), marginTop: px(8) }} contentFit="contain" />
      <KidBody>Today you did all this</KidBody>
      {titles.length === 0 ? <KidBody size={16}>A quiet day.</KidBody> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: px(8), marginTop: px(10), justifyContent: 'center' }}>
        {titles.map((item) => {
          const art = itemArt(item.icon);
          return (
            <View key={item.title} style={{ width: px(48), height: px(48), borderRadius: px(24), backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              {art.source ? <Image source={art.source} style={{ width: px(34), height: px(34) }} contentFit="contain" /> : null}
              {item.self ? <Image source={sprite.star} style={{ position: 'absolute', right: -4, top: -4, width: px(16), height: px(16) }} contentFit="contain" /> : null}
            </View>
          );
        })}
      </View>
      <Text style={{ marginTop: px(18), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(18), color: '#8C7CC4', textAlign: 'center' }}>See you in the morning.</Text>
    </>
  );
}

export function LongSleepScreen() {
  return (
    <KidScreen bg="morning" left={<KidLock />} right={<KidJar />} foot={<Wake />}>
      <SleepBody />
    </KidScreen>
  );
}

function Wake() {
  const px = usePx();
  const router = useRouter();
  return <KidButton label="Wake up, Pip!" icon={<SunMark size={px(26)} />} onPress={() => router.replace('/child')} />;
}

function SleepBody() {
  const px = usePx();
  return (
    <>
      <View style={{ width: px(200), height: px(200) }}>
        <Image source={sprite.sleepy} style={{ width: px(200), height: px(200) }} contentFit="contain" />
        <Text style={{ position: 'absolute', right: px(8), top: 0, fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(28), color: '#B9A8E6' }}>z</Text>
      </View>
      <KidDisplay size={32}>{`Pip had a big\nlong sleep.`}</KidDisplay>
      <KidBody>Your coins are all still here.</KidBody>
    </>
  );
}

