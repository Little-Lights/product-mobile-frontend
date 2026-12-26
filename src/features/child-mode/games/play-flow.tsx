import { useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { readPaused } from '@/features/learn/stores/pause-store';
import {
  CheckMark,
  CrossMark,
  KidBack,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidHome,
  KidLock,
  KidScreen,
  KidTextButton,
  KidTile,
  KidTitle,
  OfflineLine,
  kidInk,
  usePx,
} from '@/features/child-mode/components/kit';
import { useGameReward } from '@/features/child-mode/games/play-games';
import { shuffleArray } from '@/features/child-mode/lib/live-questions';
import { speak } from '@/features/child-mode/lib/speech';
import { photo, sprite, type SpriteName } from '@/features/child-mode/lib/sprites';
import { useSchedule } from '@/queries/use-kid';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type GameKind = 'rain' | 'order' | 'snack' | 'lesson';

function gameKind(title: string): GameKind {
  const text = title.toLowerCase();
  if (text.includes('rain') || text.includes('dry') || text.includes('dress')) return 'rain';
  if (text.includes('wash') || text.includes('hand') || text.includes('order')) return 'order';
  if (text.includes('snack') || text.includes('food')) return 'snack';
  return 'lesson';
}

function lessonHref(title: string, skillId: number): Href {
  return { pathname: '/child/lesson', params: { title, skillId: String(skillId) } };
}

const blurbs: Record<GameKind, string> = {
  rain: 'What keeps Pip dry?',
  order: 'What comes next?',
  snack: 'Ask for what you want',
  lesson: "Let's practise",
};

const practiceGames: { title: string; href: Href }[] = [
  { title: 'Dress Pip for rain', href: '/child/rain' },
  { title: 'Wash hands', href: '/child/order' },
  { title: 'Snack time', href: '/child/snack' },
];

export function PracticeGames() {
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const schedule = useSchedule(childId);
  const online = useOnline();
  const rows = schedule.data?.schedule ?? [];
  const [pausedSkills, setPausedSkills] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!childId) return;
    let live = true;
    void readPaused(childId).then((paused) => {
      if (live) setPausedSkills(new Set(paused.map((row) => row.skillId)));
    });
    return () => {
      live = false;
    };
  }, [childId, schedule.dataUpdatedAt]);
  const seen = new Set<number>();
  const lessons = rows.filter((row) => {
    if (row.paused) return false;
    if (pausedSkills.has(row.skill_id)) return false;
    if (seen.has(row.skill_id)) return false;
    seen.add(row.skill_id);
    return true;
  });

  return (
    <KidScreen left={<KidHome />} center={<KidTitle>Let's practise</KidTitle>} right={<KidLock />} scroll start>
      {!online ? <OfflineLine /> : null}
      {schedule.isPending && lessons.length === 0 ? <KidBody>Loading lessons.</KidBody> : null}
      {schedule.isError && lessons.length === 0 ? (
        <View style={{ alignItems: 'center', width: '100%', gap: 12 }}>
          <KidDisplay size={30}>{online ? "Lessons didn't load" : "You're offline"}</KidDisplay>
          <KidButton label="Try again" onPress={() => void schedule.refetch()} />
        </View>
      ) : null}
      <View style={{ width: '100%', gap: 14, marginTop: 8 }}>
        {practiceGames.map((game) => (
          <LessonCard key={game.title} title={game.title} href={game.href} />
        ))}
        {lessons.map((row) => (
          <LessonCard
            key={row.id}
            title={row.skill_title?.trim() || "Let's practise"}
            href={lessonHref(row.skill_title?.trim() || "Let's practise", row.skill_id)}
          />
        ))}
      </View>
    </KidScreen>
  );
}

function LessonCard({ title, href }: { title: string; href: Href }) {
  const px = usePx();
  const router = useRouter();
  const kind = gameKind(title);
  const art: ImageSource = kind === 'rain' ? photo.rain : kind === 'order' ? photo.wash3 : kind === 'snack' ? sprite.apple : sprite.trike;
  return (
    <KidTile label={title} onPress={() => router.push(href)} style={{ width: '100%', height: px(120), flexDirection: 'row', justifyContent: 'flex-start', paddingLeft: px(10), paddingRight: px(14), gap: px(12) }}>
      <View style={{ width: px(96), height: px(96), borderRadius: px(24), overflow: 'hidden', backgroundColor: '#FBF4EA', alignItems: 'center', justifyContent: 'center' }}>
        <Image source={art} style={{ width: kind === 'snack' || kind === 'lesson' ? px(80) : '100%', height: kind === 'snack' || kind === 'lesson' ? px(80) : '100%' }} contentFit={kind === 'rain' || kind === 'order' ? 'cover' : 'contain'} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), color: kidInk }}>{title}</Text>
        <Text style={{ marginTop: 4, fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(15), color: '#867B70' }}>{blurbs[kind]}</Text>
      </View>
    </KidTile>
  );
}

const rainItems: { id: SpriteName; label: string; keep: boolean }[] = [
  { id: 'raincoat', label: 'Raincoat', keep: true },
  { id: 'boots', label: 'Boots', keep: true },
  { id: 'sunglasses', label: 'Sunglasses', keep: false },
  { id: 'sandals', label: 'Sandals', keep: false },
];

export function RainGame() {
  return (
    <KidScreen left={<KidBack to="/child/games" />} right={<KidLock />} scroll start>
      <RainBody />
    </KidScreen>
  );
}

function RainBody() {
  const px = usePx();
  const router = useRouter();
  const [picks, setPicks] = useState<SpriteName[]>([]);
  const [wrong, setWrong] = useState<SpriteName | null>(null);
  function tap(id: SpriteName, keep: boolean) {
    if (!keep) {
      setWrong(id);
      speak('Those are for sunny days. Try again!');
      return;
    }
    setWrong(null);
    const next = picks.includes(id) ? picks : [...picks, id];
    setPicks(next);
    if (rainItems.filter((item) => item.keep).every((item) => next.includes(item.id))) {
      setTimeout(() => router.replace('/child/dry'), 400);
    }
  }
  return (
    <>
      <KidDisplay size={28}>{wrong ? 'Those are for sunny days.' : 'What keeps Pip dry?'}</KidDisplay>
      <KidBody size={17}>{wrong ? 'Try again!' : 'Pick two.'}</KidBody>
      <View style={{ width: '100%', height: px(220), borderRadius: px(28), overflow: 'hidden', marginTop: px(12), backgroundColor: '#E7F0FA' }}>
        <Image source={photo.rain} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        {picks.includes('raincoat') ? (
          <Image source={sprite.raincoat} style={{ position: 'absolute', width: px(110), height: px(110), alignSelf: 'center', top: px(70) }} contentFit="contain" />
        ) : null}
      </View>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), marginTop: px(14) }}>
        {rainItems.map((item) => (
          <KidTile key={item.id} label={item.label} onPress={() => tap(item.id, item.keep)} style={{ width: '47%', flexGrow: 1, height: px(92), flexDirection: 'row', gap: px(8), opacity: wrong === item.id ? 0.5 : 1 }}>
            <Image source={sprite[item.id]} style={{ width: px(58), height: px(58) }} contentFit="contain" />
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: kidInk }}>{item.label}</Text>
            {picks.includes(item.id) ? <CheckMark size={px(22)} color="#3A9E86" /> : null}
          </KidTile>
        ))}
      </View>
    </>
  );
}

export function DryHappy() {
  const coins = useGameReward(true, 'rain');
  return (
    <KidScreen bg="warm" foot={<YayGames />}>
      <DryBody coins={coins} />
    </KidScreen>
  );
}

function YayGames() {
  const router = useRouter();
  return <KidButton label="Yay!" onPress={() => router.replace('/child/games')} />;
}

function DryBody({ coins }: { coins: number }) {
  const px = usePx();
  const note =
    coins > 0
      ? `Pip is dry and you earned ${coins} ${coins === 1 ? 'coin' : 'coins'}!`
      : 'Pip is dry and ready to play!';
  return (
    <>
      <KidDisplay size={40}>Dry and happy!</KidDisplay>
      <View style={{ width: '100%', height: px(280), borderRadius: px(28), overflow: 'hidden', marginTop: px(16) }}>
        <Image source={photo.dressed} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(10), marginTop: px(14) }}>
        <Image source={sprite.raincoat} style={{ width: px(52), height: px(52) }} contentFit="contain" />
        <KidBody>{note}</KidBody>
      </View>
    </>
  );
}

const wash = [photo.wash1, photo.wash2, photo.wash3, photo.wash4] as const;
function shuffledWashOrder(): number[] {
  const mixed = shuffleArray([0, 1, 2, 3]);
  if (mixed.every((value, index) => value === index)) {
    return [3, 0, 2, 1];
  }
  return mixed;
}

export function OrderGame() {
  return (
    <KidScreen left={<KidBack to="/child/games" />} center={<KidTitle>Wash hands</KidTitle>} right={<KidLock />} scroll start>
      <OrderBody />
    </KidScreen>
  );
}

function OrderBody() {
  const px = usePx();
  const [poolOrder] = useState<number[]>(() => shuffledWashOrder());
  const [placed, setPlaced] = useState<number[]>([]);
  const [shake, setShake] = useState<{ index: number; n: number } | null>(null);
  const finished = placed.length >= 4;
  const coins = useGameReward(finished, 'order');
  const pool = poolOrder.filter((index) => !placed.includes(index));
  function tap(index: number) {
    if (index !== placed.length) {
      setShake({ index, n: (shake?.n ?? 0) + 1 });
      return;
    }
    setPlaced([...placed, index]);
  }
  const doneLine =
    coins > 0
      ? `You got it! Clean hands! +${coins} ${coins === 1 ? 'coin' : 'coins'}.`
      : 'You got it! Clean hands.';
  return (
    <>
      <KidBody size={20}>{finished ? doneLine : 'What comes next?'}</KidBody>
      <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginTop: px(14) }}>
        {wash.map((source, index) => {
          const filled = placed[index];
          return (
            <View key={index} style={{ width: px(72), height: px(72), borderRadius: px(18), overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: filled === undefined ? 2.5 : 0, borderColor: index === placed.length ? '#EC6A4C' : '#E6DDD0' }}>
              {filled !== undefined ? <Image source={wash[filled]} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
            </View>
          );
        })}
      </View>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), marginTop: px(18) }}>
        {pool.map((index) => (
          <ShakeTile key={index} token={shake?.index === index ? shake.n : 0} style={{ width: '47%', flexGrow: 1 }}>
            <KidTile label="Wash hands step" onPress={() => tap(index)} style={{ height: px(150), padding: px(8) }}>
              <Image source={wash[index]} style={{ width: '100%', height: '100%', borderRadius: px(22) }} contentFit="cover" />
            </KidTile>
          </ShakeTile>
        ))}
      </View>
      {finished ? <View style={{ marginTop: px(12), width: '100%' }}><YayGames /></View> : null}
    </>
  );
}

function ShakeTile({ token, style, children }: { token: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const shift = useSharedValue(0);
  useEffect(() => {
    if (token === 0) return;
    shift.value = withSequence(withTiming(-8, { duration: 70 }), withTiming(8, { duration: 70 }), withTiming(0, { duration: 70 }));
  }, [shift, token]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

const snacks: { id: SpriteName; label: string; word: string }[] = [
  { id: 'apple', label: 'Apple', word: 'apple' },
  { id: 'crackers', label: 'Crackers', word: 'crackers' },
  { id: 'yogurt', label: 'Yogurt', word: 'yogurt' },
  { id: 'banana', label: 'Banana', word: 'banana' },
];

export function SnackGame() {
  return (
    <KidScreen left={<KidBack to="/child/games" />} center={<KidTitle>Snack time</KidTitle>} right={<KidLock />} scroll start>
      <SnackBody />
    </KidScreen>
  );
}

function SnackBody() {
  const px = usePx();
  const [sel, setSel] = useState<SpriteName | null>(null);
  const [said, setSaid] = useState(false);
  const coins = useGameReward(said, 'snack');
  const chosen = snacks.find((item) => item.id === sel);
  const line = chosen ? `I would like ${chosen.word}, please.` : '';
  function sayLine() {
    if (!line) return;
    speak(line);
    setSaid(true);
  }
  return (
    <>
      <KidBody size={20}>What would you like?</KidBody>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), marginTop: px(12) }}>
        {snacks.map((item) => (
          <KidTile key={item.id} label={item.label} selected={sel === item.id} onPress={() => setSel(item.id)} style={{ width: '47%', flexGrow: 1, height: px(140) }}>
            <Image source={sprite[item.id]} style={{ width: px(84), height: px(84) }} contentFit="contain" />
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk }}>{item.label}</Text>
          </KidTile>
        ))}
      </View>
      {chosen ? (
        <KidCard style={{ marginTop: px(16), height: px(84), borderRadius: px(42), flexDirection: 'row', alignItems: 'center', paddingLeft: px(18), paddingRight: px(12), gap: px(8) }}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk }}>I'd like</Text>
          <Image source={sprite[chosen.id]} style={{ width: px(52), height: px(52) }} contentFit="contain" />
          <Text style={{ flex: 1, fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk }}>please</Text>
          <KidTextButton label="Say" onPress={sayLine} />
        </KidCard>
      ) : null}
      {chosen ? (
        <View style={{ width: '100%', marginTop: px(16), gap: px(8) }}>
          <KidButton label="Say it" onPress={sayLine} />
          {said && coins > 0 ? (
            <KidBody size={16}>{`Nice asking! +${coins} ${coins === 1 ? 'coin' : 'coins'}.`}</KidBody>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

export { SkillPlay as LessonPlay } from '@/features/child-mode/games/skill-play';

const talkCards: { id: SpriteName; label: string }[] = [
  { id: 'help', label: 'I need help' },
  { id: 'break', label: 'I want a break' },
  { id: 'loud', label: 'Too loud' },
  { id: 'hungry', label: "I'm hungry" },
  { id: 'toilet', label: 'Toilet' },
  { id: 'water', label: 'A drink' },
];

export function TalkBoard() {
  const router = useRouter();
  return (
    <KidScreen
      left={<KidHome />}
      center={<KidTitle size={30}>Talk</KidTitle>}
      right={<KidLock />}
      scroll
      start
      foot={
        <TalkFeet />
      }>
      <TalkGrid onPick={(id) => {
        const card = talkCards.find((item) => item.id === id);
        if (!card) return;
        speak(card.label);
        router.push({ pathname: '/child/spoken', params: { id } });
      }} />
    </KidScreen>
  );
}

function TalkFeet() {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <KidButton2 label="Yes" icon={<YesMark />} onPress={() => speak('Yes')} />
      <KidButton2 label="No" icon={<NoMark />} onPress={() => speak('No')} />
    </View>
  );
}

function YesMark() {
  const px = usePx();
  return <CheckMark size={px(26)} color="#3A9E86" />;
}

function NoMark() {
  const px = usePx();
  return <CrossMark size={px(22)} />;
}

function TalkGrid({ onPick }: { onPick: (id: SpriteName) => void }) {
  const px = usePx();
  return (
    <>
      <KidBody size={17}>Tap and Pip says it out loud.</KidBody>
      <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), marginTop: px(12) }}>
        {talkCards.map((card) => (
          <KidTile key={card.id} label={card.label} onPress={() => onPick(card.id)} style={{ width: '47%', flexGrow: 1, height: px(150), gap: 4 }}>
            <Image source={sprite[card.id]} style={{ width: px(96), height: px(96) }} contentFit="contain" />
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk, textAlign: 'center' }}>{card.label}</Text>
          </KidTile>
        ))}
      </View>
    </>
  );
}

export function SaidOutLoud() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = (one(params.id) ?? 'loud') as SpriteName;
  const card = talkCards.find((item) => item.id === id) ?? talkCards[2];
  return (
    <KidScreen left={<KidBack to="/child/talk" />} right={<KidLock />} foot={<BackTalk />}>
      {card ? <SpokenBody label={card.label} art={card.id} /> : null}
    </KidScreen>
  );
}

function BackTalk() {
  const router = useRouter();
  return <KidButton2 label="Back to Talk" onPress={() => router.replace('/child/talk')} />;
}

function SpokenBody({ label, art }: { label: string; art: SpriteName }) {
  const px = usePx();
  return (
    <>
      <View style={{ width: px(200), height: px(200), borderRadius: px(100), backgroundColor: '#FCEDE6', alignItems: 'center', justifyContent: 'center' }}>
        <Image source={sprite[art]} style={{ width: px(150), height: px(150) }} contentFit="contain" />
      </View>
      <KidDisplay size={40}>{label}</KidDisplay>
    </>
  );
}

