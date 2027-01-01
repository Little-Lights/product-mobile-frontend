import { Image, ImageBackground } from 'expo-image';
import { useNavigation, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { CodeBoxes, DarkButton, NumberPad } from '@/features/games/components/code-pad';
import { gamesStarArt, gameTileSource } from '@/features/games/lib/art';
import { findCatalogGame } from '@/features/games/lib/catalog-game';
import { isPictureWorldSlug } from '@/features/games/lib/picture-world';
import { topicBackground } from '@/features/games/lib/topic-bg';
import { checkCode, lockedSecondsLeft } from '@/features/games/lib/grown-up-code';
import { readLocalStarsToday } from '@/features/games/lib/local-stars';
import { COUNT_WITH_PIP_SLUG } from '@/features/games/lib/count-with-pip-stops';
import { finishPlaySession, type StartedSession } from '@/features/games/lib/play-sync';
import { ApplePathScreen } from '@/features/games/screens/apple-path';
import { GameFrameScreen, type GameFrameFocus } from '@/features/games/screens/game-frame';
import { useSession } from '@/providers/session-provider';
import { keys } from '@/queries/keys';
import { useGamesCatalog } from '@/queries/use-games';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { speak, stopSpeaking } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

const pipFoxHand = require('../../../../assets/optimized/games/pip-fox-hand.webp');
const pipCheering = require('../../../../assets/optimized/games/pip-cheering.webp');
const pandaCheering = require('../../../../assets/optimized/games/panda-cheering.webp');

const GUIDED_TIP_KEY = 'll.games.guidedAccessTipSeen';
const WARNING_MS = 2 * 60 * 1000;

type Overlay = 'none' | 'ask' | 'pad' | 'timesUp' | 'summary';

type Summary = {
  reason: 'unlocked' | 'time_up';
  minutesPlayed: number;
  starsEarned: number;
  balance: number;
  endStop: number | null;
  endStopTitle: string | null;
};

function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "15" -> 15, "end" or missing -> null (no timer). */
export function parsePlannedMinutes(value: string | undefined): number | null {
  if (!value || value === 'end') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Hand to Rick: the focused play mode around the shared game frame.
 *
 * The game frame hides Home and leave, Android back opens the grown-up code
 * pad, and swipe-back is off. With a play time, a gentle "2 more minutes!"
 * shows near the end, then a friendly "time's up" screen asks for a grown-up.
 * Only the 4-digit grown-up code ends it. Then the parent sees the summary.
 *
 * TODO(android-pinning): pin the app to this screen with native Android screen
 * pinning (startLockTask) while Hand to Rick is on, and unpin after the code.
 */
export function FocusPlayScreen({ slug, minutes }: { slug: string; minutes: string | undefined }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = activeChild?.name?.trim().split(/\s+/)[0] || 'Rick';
  const plannedMinutes = parsePlannedMinutes(minutes);
  const catalog = useGamesCatalog(childId);

  const [runKey, setRunKey] = useState(0);
  const [countStop, setCountStop] = useState<number | null>(null);
  const [glowStop, setGlowStop] = useState<number | null>(null);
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
  const starsAtEnd = useRef(0);
  const starsRef = useRef(0);

  // Swipe back (iPhone) is off while the phone is handed over.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);

  // One-time iPhone tip: Guided Access keeps Rick inside this app.
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void readDeviceJson<boolean>(GUIDED_TIP_KEY).then((seen) => {
      if (!seen) setGuidedTip(true);
    });
  }, []);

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

  // Android hardware back asks for a grown-up instead of leaving.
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

  // Play timer.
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
      starsAtEnd.current = starsRef.current;
      setTimeUp(true);
      setOverlay('timesUp');
      stopSpeaking();
      speak(`Great playing, ${childName}! Time to give the phone back.`);
    } else if (left <= WARNING_MS && plannedMinutes > 2 && !warning) {
      setWarning(true);
      speak('2 more minutes!');
    }
  }, [now, plannedMinutes, timeUp, warning, childName]);

  // Countdown of the 30-second wait after wrong tries.
  useEffect(() => {
    if (waitLeft <= 0) return;
    const t = setTimeout(() => setWaitLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [waitLeft]);

  const onSession = useCallback((started: StartedSession | null, at: number) => {
    session.current = started;
    startedAt.current = at;
    endedAt.current = null;
    setNow(Date.now());
  }, []);

  const onStars = useCallback((value: number) => {
    starsRef.current = value;
  }, []);

  const focus: GameFrameFocus = useMemo(
    () => ({ locked: true, plannedMinutes, onGrownUp: askGrownUp, onSession, onStars, warning: warning && !timeUp, suspended: overlay !== 'none' || guidedTip }),
    [plannedMinutes, askGrownUp, onSession, onStars, warning, timeUp, overlay, guidedTip],
  );

  // Count with Pip shows the map first. Start the lock timer at handover.
  useEffect(() => {
    if (slug !== COUNT_WITH_PIP_SLUG) return;
    if (startedAt.current === 0) {
      startedAt.current = Date.now();
      setNow(Date.now());
    }
  }, [slug, runKey]);

  const findGame = () => {
    for (const topic of catalog.data?.topics ?? []) {
      const game = topic.games.find((g) => g.slug === slug);
      if (game) return { game, topicName: topic.name };
    }
    return null;
  };
  const found = findGame();

  const unlock = async () => {
    const reason: Summary['reason'] = timeUp ? 'time_up' : 'unlocked';
    const end = endedAt.current ?? Date.now();
    const minutesPlayed = Math.max(1, Math.round((end - startedAt.current) / 60000));
    const local = await readLocalStarsToday(childId);
    let result: Summary = {
      reason,
      minutesPlayed,
      starsEarned: timeUp ? starsAtEnd.current : starsRef.current,
      balance: local.balance,
      endStop: null,
      endStopTitle: null,
    };
    if (session.current) {
      const server = await finishPlaySession(session.current, reason);
      if (server) {
        result = {
          ...result,
          minutesPlayed: Math.max(reason === 'time_up' ? minutesPlayed : 0, Math.round(server.minutes_played)),
          starsEarned: server.stars_earned,
          balance: server.balance,
          endStop: server.end_stop,
          endStopTitle: server.end_stop_title,
        };
      } else {
        const after = await readLocalStarsToday(childId);
        result.balance = after.balance;
      }
    }
    void client.invalidateQueries({ queryKey: keys.gamesCatalog(childId) });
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

  const leaveToGames = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  };

  const handBackAgain = () => {
    setSummary(null);
    setOverlay('none');
    setTimeUp(false);
    setWarning(false);
    starsRef.current = 0;
    starsAtEnd.current = 0;
    startedAt.current = Date.now();
    endedAt.current = null;
    session.current = null;
    setCountStop(null);
    setGlowStop(null);
    setRunKey((k) => k + 1);
  };

  const dismissGuidedTip = () => {
    setGuidedTip(false);
    void writeDeviceJson(GUIDED_TIP_KEY, true);
  };

  const gameName = found?.game.name ?? 'this game';
  const art = found ? gameTileSource(found.game.slug, found.game.tile_url) : null;
  const closePad = () => setOverlay(padFrom === 'timesUp' ? 'timesUp' : 'none');

  return (
    <ImageBackground
      source={topicBackground(findCatalogGame(catalog.data, slug)?.topicSlug ?? (isPictureWorldSlug(slug) ? 'picture-world' : slug === COUNT_WITH_PIP_SLUG ? 'maths' : null))}
      style={{ flex: 1 }}
      contentFit="cover">
      {slug === COUNT_WITH_PIP_SLUG && countStop == null ? (
        <ApplePathScreen
          key={runKey}
          focus={focus}
          glowStop={glowStop ?? undefined}
          onPickStop={(stop) => {
            setGlowStop(null);
            setCountStop(stop);
          }}
        />
      ) : (
        <GameFrameScreen
          key={`${runKey}-${countStop ?? 'game'}`}
          slug={slug}
          stop={countStop ?? undefined}
          focus={focus}
          onBackToPath={
            slug === COUNT_WITH_PIP_SLUG
              ? (glow) => {
                  setGlowStop(glow ?? null);
                  setCountStop(null);
                }
              : undefined
          }
        />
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
                Enter your code to leave {childName}&apos;s game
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
                {art ? <Image source={art} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{gameName}</Text>
                {found ? (
                  <Text style={{ ...geist('500'), fontSize: 13.5, color: parent.color.ink2, marginTop: 2 }}>
                    {found.topicName} · {found.game.is_path ? 'Learning path' : 'Standalone'}
                  </Text>
                ) : null}
              </View>
            </View>
            <Text style={{ ...geist('500'), fontSize: 16, lineHeight: 23, color: parent.color.ink, marginTop: 14 }}>
              {childName} played {gameName} for {summary.minutesPlayed} min and earned {summary.starsEarned}{' '}
              {summary.starsEarned === 1 ? 'star' : 'stars'}.
              {summary.endStop != null ? ` Now on stop ${summary.endStop}${summary.endStopTitle ? `, ${summary.endStopTitle}` : ''}.` : ''}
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
            <DarkButton label="Done" onPress={leaveToGames} />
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
              triple-click the side button while this game is open. Triple-click again and enter your iPhone passcode to
              turn it off.
            </Text>
            <View style={{ marginTop: 18 }}>
              <DarkButton label="Got it" onPress={dismissGuidedTip} />
            </View>
          </View>
        </View>
      ) : null}
    </ImageBackground>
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
