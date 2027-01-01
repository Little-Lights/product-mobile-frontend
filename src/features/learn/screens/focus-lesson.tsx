import { Image } from 'expo-image';
import { useNavigation, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSkill } from '@/api/endpoints/learning';
import { Icon } from '@/components/ui/icon';
import { CodeBoxes, DarkButton, NumberPad } from '@/features/games/components/code-pad';
import { gamesStarArt } from '@/features/games/lib/art';
import { checkCode, lockedSecondsLeft } from '@/features/games/lib/grown-up-code';
import { readLocalStarsToday } from '@/features/games/lib/local-stars';
import { beginPlaySession, finishPlaySession, type StartedSession } from '@/features/games/lib/play-sync';
import { parsePlannedMinutes } from '@/features/games/screens/focus-play';
import { LessonVideo } from '@/features/learn/components/lesson-video';
import { lessonArt } from '@/features/learn/lib/lesson-art';
import { LessonQuiz } from '@/features/learn/screens/lesson-quiz';
import { useSession } from '@/providers/session-provider';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { speak, stopSpeaking } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

const pipFoxHand = require('../../../../assets/optimized/games/pip-fox-hand.webp');
const pipCheering = require('../../../../assets/optimized/games/pip-cheering.webp');
const pandaCheering = require('../../../../assets/optimized/games/panda-cheering.webp');

const GUIDED_TIP_KEY = 'll.games.guidedAccessTipSeen';
const WARNING_MS = 2 * 60 * 1000;

type Overlay = 'none' | 'ask' | 'pad' | 'timesUp' | 'summary';
type Stage = 'video' | 'quiz';

type Summary = {
  reason: 'unlocked' | 'time_up';
  minutesPlayed: number;
  starsEarned: number;
  balance: number;
};

function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Hand to Rick for a lesson. The video plays locked, then the quiz.
 * Home and leave are hidden, back asks for a grown-up, and the same
 * 2-minute warning, time's up, unlock pad and summary apply.
 */
export function FocusLessonScreen({ lessonId, minutes }: { lessonId: number; minutes: string | undefined }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = activeChild?.name?.trim().split(/\s+/)[0] || 'Rick';
  const plannedMinutes = parsePlannedMinutes(minutes);

  const skill = useQuery({
    queryKey: keys.skill(lessonId),
    queryFn: ({ signal }) => getSkill(lessonId, signal),
    enabled: lessonId > 0,
  });

  const [stage, setStage] = useState<Stage>('video');
  const [runKey, setRunKey] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [padFrom, setPadFrom] = useState<'ask' | 'timesUp'>('ask');
  const [timeUp, setTimeUp] = useState(false);
  const [warning, setWarning] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [guidedTip, setGuidedTip] = useState(false);

  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);
  const [waitLeft, setWaitLeft] = useState(0);
  const checking = useRef(false);

  const session = useRef<StartedSession | null>(null);
  const startedAt = useRef<number>(0);
  const endedAt = useRef<number | null>(null);

  const lesson = skill.data;
  const title = lesson?.title?.trim() || 'Lesson';
  const categoryName = lesson?.categories?.[0] ?? '';
  const videoUri =
    mediaUrl(lesson?.video_url) ?? mediaUrl(lesson?.steps?.find((step) => step.video_url)?.video_url);
  const poster =
    mediaUrl(lesson?.thumbnail_url) ?? mediaUrl(lesson?.steps?.find((step) => step.thumbnail_url)?.thumbnail_url);
  const still = lessonArt(title, categoryName);
  const lockedBusy = overlay !== 'none' || timeUp;
  const waitingForLesson = skill.isPending && !lesson;
  const showVideo = !waitingForLesson && Boolean(videoUri) && stage === 'video';

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void readDeviceJson<boolean>(GUIDED_TIP_KEY).then((seen) => {
      if (!seen) setGuidedTip(true);
    });
  }, []);

  useEffect(() => {
    if (lessonId <= 0 || childId <= 0) return;
    let alive = true;
    session.current = null;
    startedAt.current = Date.now();
    void beginPlaySession(childId, '', {
      mode: 'hand_to_child',
      plannedMinutes,
      lessonId,
    }).then((started) => {
      if (!alive) return;
      session.current = started;
    });
    return () => {
      alive = false;
    };
  }, [childId, lessonId, plannedMinutes, runKey]);

  const openPad = useCallback((from: 'ask' | 'timesUp') => {
    stopSpeaking();
    setPadFrom(from);
    setEntry('');
    setWrong(false);
    setOverlay('pad');
    void lockedSecondsLeft().then((left) => setWaitLeft(left));
  }, []);

  const askGrownUp = useCallback(() => {
    stopSpeaking();
    if (timeUp) {
      setOverlay('timesUp');
      return;
    }
    setOverlay('ask');
  }, [timeUp]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (overlay === 'summary') return true;
      if (overlay === 'pad') {
        setOverlay(padFrom === 'timesUp' ? 'timesUp' : 'none');
        return true;
      }
      if (overlay === 'ask') {
        setOverlay('none');
        return true;
      }
      if (overlay === 'timesUp') return true;
      askGrownUp();
      return true;
    });
    return () => sub.remove();
  }, [overlay, padFrom, askGrownUp]);

  useEffect(() => {
    if (plannedMinutes == null || timeUp || overlay === 'summary') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [plannedMinutes, timeUp, overlay, runKey]);

  useEffect(() => {
    if (plannedMinutes == null || timeUp || startedAt.current === 0) return;
    const left = startedAt.current + plannedMinutes * 60 * 1000 - now;
    if (left <= 0) {
      endedAt.current = Date.now();
      setTimeUp(true);
      setOverlay('timesUp');
      stopSpeaking();
      speak(`Great playing, ${childName}! Time to give the phone back.`, { force: true });
    } else if (left <= WARNING_MS && plannedMinutes > 2 && !warning) {
      setWarning(true);
      speak('2 more minutes!', { force: true });
    }
  }, [now, plannedMinutes, timeUp, warning, childName]);

  useEffect(() => {
    if (waitLeft <= 0) return;
    const t = setTimeout(() => setWaitLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [waitLeft]);

  const unlock = async () => {
    const reason: Summary['reason'] = timeUp ? 'time_up' : 'unlocked';
    const end = endedAt.current ?? Date.now();
    const minutesPlayed = Math.max(1, Math.round((end - startedAt.current) / 60000));
    const local = await readLocalStarsToday(childId);
    let result: Summary = {
      reason,
      minutesPlayed,
      starsEarned: 0,
      balance: local.balance,
    };
    if (session.current) {
      const server = await finishPlaySession(session.current, reason);
      if (server) {
        result = {
          ...result,
          minutesPlayed: Math.max(reason === 'time_up' ? minutesPlayed : 0, Math.round(server.minutes_played)),
          starsEarned: server.stars_earned,
          balance: server.balance,
        };
      } else {
        const after = await readLocalStarsToday(childId);
        result.balance = after.balance;
      }
    }
    void client.invalidateQueries({ queryKey: keys.gamesStarsToday(childId) });
    setSummary(result);
    setOverlay('summary');
  };

  const onDigit = async (digit: string) => {
    if (checking.current || waitLeft > 0 || entry.length >= 4) return;
    const next = entry + digit;
    setEntry(next);
    setWrong(false);
    if (next.length < 4) return;
    checking.current = true;
    try {
      const result = await checkCode(next);
      if (result.ok) {
        await unlock();
      } else if (result.locked) {
        setWaitLeft(result.secondsLeft);
        setEntry('');
      } else {
        setWrong(true);
        setTimeout(() => setEntry(''), 450);
      }
    } finally {
      checking.current = false;
    }
  };

  const onDelete = () => {
    if (waitLeft > 0) return;
    setWrong(false);
    setEntry((value) => value.slice(0, -1));
  };

  const leaveToLearn = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  };

  const handBackAgain = () => {
    setSummary(null);
    setOverlay('none');
    setTimeUp(false);
    setWarning(false);
    setStage(videoUri ? 'video' : 'quiz');
    startedAt.current = Date.now();
    endedAt.current = null;
    session.current = null;
    setNow(Date.now());
    setRunKey((k) => k + 1);
  };

  const dismissGuidedTip = () => {
    setGuidedTip(false);
    void writeDeviceJson(GUIDED_TIP_KEY, true);
  };

  const closePad = () => setOverlay(padFrom === 'timesUp' ? 'timesUp' : 'none');
  const art = useMemo(() => poster, [poster]);

  return (
    <View style={{ flex: 1, backgroundColor: '#EAF4E2' }}>
      {waitingForLesson ? (
        <View style={{ flex: 1, paddingTop: insets.top + 24, alignItems: 'center' }}>
          <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>Loading the lesson…</Text>
        </View>
      ) : showVideo && videoUri ? (
        <View style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, paddingHorizontal: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Grown-up"
              onPress={askGrownUp}
              style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="lock-outline" size={20} color="rgba(60,50,40,0.55)" />
            </Pressable>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, height: 42, alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
              <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }} numberOfLines={1}>
                {title}
              </Text>
            </View>
            <View style={{ width: 48 }} />
          </View>

          {warning && !timeUp ? (
            <View
              pointerEvents="none"
              style={{
                marginTop: 14,
                alignSelf: 'center',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: '#FFFFFF',
                borderRadius: 24,
                paddingLeft: 8,
                paddingRight: 20,
                paddingVertical: 6,
                ...shadow('e1'),
              }}>
              <Image source={pipFoxHand} style={{ width: 34, height: 34 }} contentFit="contain" />
              <Text style={{ ...geist('700'), fontSize: 19, color: parent.color.ink }}>2 more minutes!</Text>
            </View>
          ) : null}

          <View style={{ flex: 1, marginTop: 16, borderRadius: 28, overflow: 'hidden', backgroundColor: '#F4DFC2' }}>
            <LessonVideo
              key={`${runKey}-${videoUri}`}
              uri={videoUri}
              poster={poster}
              autoPlay
              fit="cover"
              paused={lockedBusy}
              onEnded={() => setStage('quiz')}
            />
          </View>
          <View style={{ marginTop: 14, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10 }}>
            <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>{title}</Text>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {warning && !timeUp ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: insets.top + 8,
                alignSelf: 'center',
                zIndex: 2,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: '#FFFFFF',
                borderRadius: 24,
                paddingLeft: 8,
                paddingRight: 20,
                paddingVertical: 6,
                ...shadow('e1'),
              }}>
              <Image source={pipFoxHand} style={{ width: 34, height: 34 }} contentFit="contain" />
              <Text style={{ ...geist('700'), fontSize: 19, color: parent.color.ink }}>2 more minutes!</Text>
            </View>
          ) : null}
          <LessonQuiz key={`${runKey}-quiz`} skillId={lessonId} locked onBack={askGrownUp} />
        </View>
      )}

      {overlay === 'ask' ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(40,34,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#FFFDF8', borderRadius: 30, padding: 22, alignItems: 'center' }}>
            <Image source={pipFoxHand} style={{ width: 130, height: 150 }} contentFit="contain" />
            <Text style={{ ...geist('700'), fontSize: 30, lineHeight: 36, color: parent.color.ink, textAlign: 'center', marginTop: 6 }}>
              Ask a grown-up{'\n'}to unlock
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Keep playing"
              onPress={() => setOverlay('none')}
              style={{ marginTop: 22, width: '100%', height: 60, borderRadius: 30, backgroundColor: '#3E8E5A', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('700'), fontSize: 20, color: '#FFFFFF' }}>Keep playing</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Grown-up"
              onPress={() => openPad('ask')}
              style={{ marginTop: 12, width: '100%', height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: parent.color.border, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>Grown-up</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {overlay === 'timesUp' ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: '#BFE3F5', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28, alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 36, paddingHorizontal: 26, paddingVertical: 16 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ ...geist('700'), fontSize: 32, letterSpacing: -0.6, color: parent.color.ink }}>Great playing, {childName}!</Text>
          </View>
          <View style={{ marginTop: 14, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 24, paddingHorizontal: 22, paddingVertical: 10 }}>
            <Text style={{ ...geist('600'), fontSize: 19, color: parent.color.ink2 }}>Time to give the phone back.</Text>
          </View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Image source={pipCheering} style={{ width: 160, height: 220 }} contentFit="contain" />
            <Image source={pandaCheering} style={{ width: 160, height: 230 }} contentFit="contain" />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grown-up"
            onPress={() => openPad('timesUp')}
            style={{ width: 220, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>Grown-up</Text>
          </Pressable>
        </View>
      ) : null}

      {overlay === 'pad' ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: parent.color.bg, paddingTop: insets.top, paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 16) + 10 }}>
          <View style={{ height: 56, marginTop: 4, alignItems: 'flex-end', justifyContent: 'center' }}>
            {padFrom === 'ask' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={closePad}
                style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: parent.color.surface, alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
                <Icon name="close-x" size={16} color={parent.color.ink} />
              </Pressable>
            ) : null}
          </View>
          {waitLeft > 0 ? (
            <>
              <Text style={{ ...geist('700'), fontSize: 30, letterSpacing: -0.7, color: parent.color.ink, textAlign: 'center', marginTop: 28 }}>
                Let&apos;s take a short pause
              </Text>
              <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink2, textAlign: 'center', marginTop: 8 }}>
                Try again in {clock(waitLeft)}
              </Text>
              <View style={{ alignSelf: 'center', marginTop: 26, width: 104, height: 104, borderRadius: 52, borderWidth: 6, borderColor: '#F2C46A', backgroundColor: parent.color.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('600'), fontSize: 28, color: parent.color.ink }}>{clock(waitLeft)}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={{ ...geist('700'), fontSize: 30, letterSpacing: -0.7, color: parent.color.ink, textAlign: 'center', marginTop: 40 }}>
                Grown-up code
              </Text>
              <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink2, textAlign: 'center', marginTop: 8 }}>
                Enter your code to leave {childName}&apos;s lesson
              </Text>
              <View style={{ marginTop: 28 }}>
                <CodeBoxes length={4} value={entry} />
              </View>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2, textAlign: 'center', marginTop: 14, minHeight: 20 }}>
                {wrong ? 'Try again' : ''}
              </Text>
            </>
          )}
          <View style={{ marginTop: waitLeft > 0 ? 26 : 18 }}>
            <NumberPad onDigit={(d) => void onDigit(d)} onDelete={onDelete} disabled={waitLeft > 0} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Forgot code?"
            onPress={() => router.push({ pathname: '/learn/grown-up-reset', params: { from: 'lock' } } as unknown as Href)}
            style={{ marginTop: 'auto', alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: '#B84E27' }}>Forgot code?</Text>
          </Pressable>
        </View>
      ) : null}

      {overlay === 'summary' && summary ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: parent.color.bg, paddingTop: insets.top + 24, paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 16) + 12 }}>
          <View style={{ alignItems: 'center' }}>
            <Image source={pipCheering} style={{ width: 120, height: 130 }} contentFit="contain" />
            <Text style={{ ...geist('700'), fontSize: 13, letterSpacing: 1.2, color: summary.reason === 'time_up' ? '#A8741A' : '#3E8E5A', marginTop: 6 }}>
              {summary.reason === 'time_up' ? "TIME'S UP" : 'UNLOCKED'}
            </Text>
            {summary.reason === 'time_up' ? (
              <>
                <Text style={{ ...geist('700'), fontSize: 30, letterSpacing: -0.7, color: parent.color.ink, marginTop: 4 }}>Time&apos;s up</Text>
                <Text style={{ ...geist('700'), fontSize: 30, letterSpacing: -0.7, color: parent.color.ink }}>
                  {childName} played for {summary.minutesPlayed} min
                </Text>
              </>
            ) : (
              <Text style={{ ...geist('700'), fontSize: 30, letterSpacing: -0.7, color: parent.color.ink, marginTop: 4 }}>Welcome back</Text>
            )}
          </View>

          <View style={{ marginTop: 22, padding: 16, backgroundColor: parent.color.surface, borderWidth: 1, borderColor: parent.color.border, borderRadius: 22, ...shadow('e1') }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 96, height: 66, borderRadius: 13, overflow: 'hidden', backgroundColor: parent.color.surface2 }}>
                {art ? <Image source={{ uri: art }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : still ? <Image source={still} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{title}</Text>
                <Text style={{ ...geist('500'), fontSize: 13.5, color: parent.color.ink2, marginTop: 2 }}>Lesson · Video + quiz</Text>
              </View>
            </View>
            <Text style={{ ...geist('500'), fontSize: 16, lineHeight: 23, color: parent.color.ink, marginTop: 14 }}>
              {childName} watched {title} for {summary.minutesPlayed} min and earned {summary.starsEarned}{' '}
              {summary.starsEarned === 1 ? 'star' : 'stars'}.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <SummaryTile value={`${summary.minutesPlayed} min`} label="Played" />
              <SummaryTile value={String(summary.starsEarned)} label="Stars earned" star />
              <SummaryTile value={String(summary.balance)} label="Stars in all" star />
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 }}>
            <Icon name="lock-outline" size={14} color={parent.color.ink3} />
            <Text style={{ ...geist('500'), fontSize: 13.5, color: parent.color.ink3 }}>The phone is unlocked for you.</Text>
          </View>

          <View style={{ marginTop: 'auto', gap: 12 }}>
            <DarkButton label="Done" onPress={leaveToLearn} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hand back again"
              onPress={handBackAgain}
              style={({ pressed }) => ({
                height: 56,
                borderRadius: 18,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ ...geist('700'), fontSize: 16.5, color: parent.color.ink }}>Hand back again</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {guidedTip ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(40,34,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#FFFDF8', borderRadius: 28, padding: 22 }}>
            <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>Tip for iPhone</Text>
            <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink2, marginTop: 8 }}>
              To stop {childName} leaving the app, turn on Guided Access: Settings, Accessibility, Guided Access. Then
              triple-click the side button while this lesson is open. Triple-click again and enter your iPhone passcode to
              turn it off.
            </Text>
            <View style={{ marginTop: 18 }}>
              <DarkButton label="Got it" onPress={dismissGuidedTip} />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function SummaryTile({ value, label, star }: { value: string; label: string; star?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F3ED', borderRadius: 16, paddingVertical: 12, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {star ? <Image source={gamesStarArt} style={{ width: 18, height: 18 }} contentFit="contain" /> : null}
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{value}</Text>
      </View>
      <Text style={{ ...geist('500'), fontSize: 12.5, color: parent.color.ink2, marginTop: 2 }}>{label}</Text>
    </View>
  );
}
