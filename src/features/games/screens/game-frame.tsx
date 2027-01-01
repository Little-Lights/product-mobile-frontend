import { ImageBackground } from 'expo-image';
import { GameImage as Image } from '../components/game-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { BalanceBoard } from '@/features/games/components/balance-board';
import { BowlBoard } from '@/features/games/components/bowl-board';
import { LetterMatchBoard } from '@/features/games/components/letter-match-board';
import { NumberHopBoard } from '@/features/games/components/number-hop-board';
import { PicnicBoard } from '@/features/games/components/picnic-board';
import { RhymeBoard } from '@/features/games/components/rhyme-board';
import { ShareBoard } from '@/features/games/components/share-board';
import { ShopBoard } from '@/features/games/components/shop-board';
import { SpellingBoard } from '@/features/games/components/spelling-board';
import { CountVisualView } from '@/features/games/components/count-visual';
import { CalmBreathe } from '@/features/games/components/calm-breathe';
import { DayOrderBoard } from '@/features/games/components/day-order-board';
import { LargeTile } from '@/features/games/components/large-tile';
import { LetterSoundChoices } from '@/features/games/components/letter-sound-choices';
import { MazeBoard } from '@/features/games/components/maze-board';
import { TraceBoard } from '@/features/games/components/trace-board';
import { WordBuilderBoard } from '@/features/games/components/word-builder-board';
import { TraceNumbersBoard } from '@/features/games/components/trace-numbers-board';
import { MathsSceneView } from '@/features/games/components/maths-scene';
import { PictureChoices } from '@/features/games/components/picture-choices';
import { FloatSinkBoard } from '@/features/games/components/float-sink-board';
import { MemoryGardenBoard } from '@/features/games/components/memory-garden-board';
import { NextPatternBoard } from '@/features/games/components/next-pattern-board';
import { ShapeMatchBoard } from '@/features/games/components/shape-match-board';
import { currentPlaySession, rememberPlaySession } from '@/features/games/lib/active-session';
import { gamesStarArt } from '@/features/games/lib/art';
import { findCatalogGame } from '@/features/games/lib/catalog-game';
import { readCountProgress, recordLocalCountAnswer, syncCountProgressFromServer, writeCountLevel } from '@/features/games/lib/count-progress';
import {
  COUNT_GUIDED_SIZE,
  countTapTarget,
  countTeachQuestion,
  generateCountQuestion,
  type CountQuestion,
} from '@/features/games/lib/count-with-pip-generator';
import { COUNT_WITH_PIP_SLUG, countStopByIndex, rememberCountStops } from '@/features/games/lib/count-with-pip-stops';
import { rememberGamePacks } from '@/features/games/lib/game-packs';
import {
  isMazeQuestion,
  isOrderQuestion,
  isPairsQuestion,
  isPickQuestion,
  isShapeQuestion,
  isTraceQuestion,
  localGameContent,
  type GameContent,
  type GameQuestion,
  type PickQuestion,
} from '@/features/games/lib/game-content';
import {
  beginLocalPlaySession,
  beginPlaySession,
  finishPlaySession,
  flushPendingGameEvents,
  isGameNotLive,
  newClientId,
  playNow,
  recordAnswer,
  type StartedSession,
} from '@/features/games/lib/play-sync';
import { childRound, twoChoices } from '../lib/play-round';
import { PipSpikes } from '../components/quantity';
import { Trail, PlayTools, ThemePicker, type Interest } from '../components/play-tools';
import { TraceEngine } from '../components/trace-engine';
import { letterStrokes } from '../lib/stroke-paths';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { readGameLevel, writeGameLevel } from '@/features/games/lib/game-level';
import { newSessionSeed, questionFingerprint, type RoundItem } from '@/features/games/lib/session-round';
import { spokenQuestionLine } from '@/features/games/lib/spoken-question';
import { applyLevelNudge, readLevelNudge, writeLevelNudge } from '@/features/games/lib/level-nudge';
import { alwaysLocalPlay, comingSoonLocalPlay } from '@/features/games/lib/local-play';
import { topicBackground } from '@/features/games/lib/topic-bg';
import { DAILY_STAR_CAP, readLocalStarsToday } from '@/features/games/lib/local-stars';
import { getProgress } from '@/api/endpoints/learning';
import { wordsFromProgress, STARTER_WORDS } from '@/features/games/lib/lesson-words';
import { useSession } from '@/providers/session-provider';
import { keys } from '@/queries/keys';
import { useGameDetail, useGamesCatalog } from '@/queries/use-games';
import { speak, stopSpeaking, setNarration } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

const pandaCheering = require('../../../../assets/optimized/games/panda-cheering.webp');
const pipPointing = require('../../../../assets/optimized/games/pip-pointing.webp');
const pipFoxHand = require('../../../../assets/optimized/games/pip-fox-hand.webp');
const pipCheering = require('../../../../assets/optimized/games/pip-cheering.webp');
const calmCloud = require('../../../../assets/optimized/games/icon-calm-cloud.webp');

type Phase = 'start' | 'question' | 'roundDone' | 'stopOpen';

const COUNT_CONTENT: GameContent = {
  slug: COUNT_WITH_PIP_SLUG,
  name: 'Count with Pip',
  kind: 'pick_one',
  roundSize: 5,
  stops: [],
};

export type GameFrameFocus = {
  /** Hand to Rick: no Home or leave buttons, and a small grown-up button instead. */
  locked: boolean;
  /** Minutes planned, or null for "Until the game ends". */
  plannedMinutes: number | null;
  onGrownUp: () => void;
  /** The play session began (null if it could not start). */
  onSession: (session: StartedSession | null, startedAt: number) => void;
  /** Stars earned in this session so far. */
  onStars: (stars: number) => void;
  /** Show the gentle "2 more minutes!" banner above the question. */
  warning?: boolean;
  suspended?: boolean;
};

export function GameFrameScreen({
  slug,
  focus,
  stop,
  onBackToPath,
}: {
  slug: string;
  focus?: GameFrameFocus;
  stop?: number;
  onBackToPath?: (glowStop?: number) => void;
}) {
  const locked = focus?.locked === true;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const compactStage = window.height <= 800;
  const client = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = activeChild?.name?.trim().split(/\s+/)[0] || 'friend';
  const catalog = useGamesCatalog(childId);
  const isCount = slug === COUNT_WITH_PIP_SLUG;
  const detail = useGameDetail(slug, childId);
  const catalogMatch = findCatalogGame(catalog.data, slug);
  const catalogGame = catalogMatch?.game ?? null;
  const topicSlug = catalogMatch?.topicSlug ?? null;
  const catalogStatus = catalogGame?.status;
  const localPicturePlay = comingSoonLocalPlay(slug, catalogStatus) || alwaysLocalPlay(slug);
  const catalogNotLive = catalogStatus != null && catalogStatus !== 'live' && !localPicturePlay;
  const displayName = catalogGame?.name;

  const usesLessons = catalogGame?.uses_lessons === true;
  const lessonProgress = useQuery({
    queryKey: keys.progress(childId),
    queryFn: ({ signal }) => getProgress(childId, signal),
    enabled: usesLessons && childId > 0,
  });
  const lessonWords = useMemo(
    () => (usesLessons ? wordsFromProgress(lessonProgress.data) : [...STARTER_WORDS]),
    [usesLessons, lessonProgress.data],
  );
  const packs = detail.data?.packs;
  const content = useMemo(() => {
    rememberGamePacks(packs);
    return isCount ? COUNT_CONTENT : localGameContent(slug, lessonWords);
  }, [isCount, slug, lessonWords, packs]);

  const [phase, setPhase] = useState<Phase>('start');
  const [index, setIndex] = useState(0);
  const [pauseMenu, setPaused] = useState(false);
  const paused = pauseMenu || !!focus?.suspended;
  const [calm, setCalm] = useState(false);
  const [hintOn, setHintOn] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [tryAgain, setTryAgain] = useState(false);
  const [starPop, setStarPop] = useState<number | null>(null);
  const [sessionStars, setSessionStars] = useState(0);
  const [roundStars, setRoundStars] = useState(0);
  const [todayEarned, setTodayEarned] = useState(0);
  const [answeredInRound, setAnsweredInRound] = useState(0);
  const hinted = useRef(false);
  const session = useRef<StartedSession | null>(null);
  const busy = useRef(false);
  const [notLive, setNotLive] = useState(false);
  const [countQuestion, setCountQuestion] = useState<CountQuestion | null>(null);
  const [countPhase, setCountPhase] = useState<'teach' | 'guided' | 'play'>('teach');
  const [teachReady, setTeachReady] = useState(false);
  const [countUnlocked, setCountUnlocked] = useState(false);
  const [hopNow, setHopNow] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [playStop, setPlayStop] = useState(stop ?? 1);
  const [playLevel, setPlayLevel] = useState(1);
  const [interest, setInterest] = useState<Interest>('animals');
  const themeKey = `ll.games.interest.${childId}`;
  useEffect(() => {
    let active = true;
    void readDeviceJson<Interest>(themeKey).then(value => {
      if (active && value && ['animals', 'trains', 'dinosaurs'].includes(value)) setInterest(value);
    });
    return () => { active = false; };
  }, [themeKey]);
  const [readAloud, setReadAloud] = useState(false);
  useEffect(() => {
    setNarration(readAloud);
    return () => setNarration(false);
  }, [readAloud]);
  const [sessionReady, setSessionReady] = useState(!locked);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [phonicsTrace, setPhonicsTrace] = useState(false);
  const [stagePrompt, setStagePrompt] = useState('');
  const [failure, setFailure] = useState(false);
  const startPending = useRef(false);
  const [advance, setAdvance] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (!advance || paused) return;
    const timer = setTimeout(() => {
      setAdvance(null);
      advance();
    }, slug === 'float-or-sink' ? 3200 : 1250);
    return () => clearTimeout(timer);
  }, [advance, paused, slug]);
  const [roundQuestions, setRoundQuestions] = useState<RoundItem[]>([]);
  const previousRoundKeys = useRef<string[]>([]);

  const [openedStop, setOpenedStop] = useState<number | null>(null);
  const usedKeys = useRef(new Set<string>());
  const lastCountKey = useRef<string | undefined>(undefined);
  const guidedAnswered = useRef(0);
  const resumeCount = useRef<{ question: CountQuestion; phase: 'guided' | 'play'; unlocked: boolean } | null>(null);
  const missCount = useRef(0);
  const playStopRef = useRef(playStop);
  const playLevelRef = useRef(playLevel);
  useEffect(() => {
    playStopRef.current = playStop;
    playLevelRef.current = playLevel;
  }, [playStop, playLevel]);

  const dealRound = (level: number, avoidPrevious: boolean) => {
    if (!content) return;
    const seed = newSessionSeed();
    const round = childRound(content, level, seed, avoidPrevious ? previousRoundKeys.current : []);
    const last = round[round.length - 1];
    previousRoundKeys.current = [
      ...round.flatMap((row) => [row.q.key, questionFingerprint(row.q)]),
      ...(slug === 'trace-numbers' && last && isPickQuestion(last.q) ? [`trace-last:${last.q.answerId}`] : []),
    ];
    setRoundQuestions(round);
    setIndex(0);
  };

  const current = roundQuestions[index];
  const question: GameQuestion | CountQuestion | null = isCount ? countQuestion : (current?.q ?? null);
  const pickQuestion: PickQuestion | CountQuestion | null =
    isCount ? countQuestion : question && isPickQuestion(question) ? question : null;
  const questionStop = isCount ? playStop : (current?.stop.index ?? 1);
  const questionLevel = isCount ? countQuestion?.level ?? playLevel : (current?.stop.level ?? 1);
  const roundSize = isCount ? COUNT_CONTENT.roundSize! : roundQuestions.length;
  const soundLetter = slug === 'letter-sounds' && pickQuestion ? pickQuestion.heroLetter ?? pickQuestion.answerId.toUpperCase() : '';
  const guidedCount = isCount && countPhase === 'guided' && !countUnlocked && countQuestion?.visual.kind !== 'quick';
  const spokenLine = guidedCount
    ? 'Tap each gold ring to count.'
    : stagePrompt || (phonicsTrace ? `Trace the letter ${soundLetter}.` : question ? spokenQuestionLine(question) : '');
  const nextLevel = isCount && !replaying ? playLevel : Math.min(3, playLevel + 1);
  const nextLevelLabel = nextLevel > questionLevel ? `Level ${nextLevel}` : 'Play again';
  const bowlScene = pickQuestion?.scene?.kind === 'bowls' ? pickQuestion.scene : null;
  const hopScene = pickQuestion?.scene?.kind === 'hop' ? pickQuestion.scene : null;
  const picnicScene = pickQuestion?.scene?.kind === 'picnic' ? pickQuestion.scene : null;
  const shareScene = pickQuestion?.scene?.kind === 'share' ? pickQuestion.scene : null;
  const balanceScene = pickQuestion?.scene?.kind === 'balance' ? pickQuestion.scene : null;
  const shopScene = pickQuestion?.scene?.kind === 'shop' ? pickQuestion.scene : null;
  const isBowlGame = slug === 'which-bowl-has-more';
  const isHopGame = slug === 'number-hop';
  const isPicnicGame = slug === 'pips-picnic';
  const isShareGame = slug === 'fair-sharing';
  const isBalanceGame = slug === 'balance-it';
  const isShopGame = slug === 'pips-shop';
  const isSpellingGame = slug === 'spelling';
  const isRhymeGame = slug === 'rhyme-time';
  const isBigSmallGame = slug === 'big-small-letters';
  const customLetterBoard = isSpellingGame || isBigSmallGame;
  const isFloatGame = slug === 'float-or-sink';
  const isNextGame = slug === 'what-comes-next';
  const customPictureBoard = isRhymeGame || isFloatGame || isNextGame;

  useEffect(() => {
    if (isCount) rememberCountStops(detail.data?.stops);
    rememberGamePacks(detail.data?.packs);
  }, [detail.data, isCount]);

  const dealCountQuestion = (nextStop: number, nextLevel: number, phase: 'guided' | 'play') => {
    const rules = detail.data?.stops.find((row) => row.index === nextStop)?.rules;
    const next = twoChoices(generateCountQuestion(nextStop, nextLevel, rules, Math.random, usedKeys.current, lastCountKey.current), Math.random);
    lastCountKey.current = next.key;
    setCountPhase(phase);
    setTeachReady(false);
    const tapTarget = countTapTarget(next.visual);
    setCountUnlocked(phase === 'play' || (tapTarget === 0 && next.visual.kind !== 'quick'));
    setCountQuestion(next);
  };

  const beginCountTeach = (nextStop: number, nextLevel: number) => {
    resumeCount.current = null;
    guidedAnswered.current = 0;
    lastCountKey.current = undefined;
    setCountPhase('teach');
    setTeachReady(false);
    setCountUnlocked(false);
    const rules = detail.data?.stops.find((row) => row.index === nextStop)?.rules;
    setCountQuestion(countTeachQuestion(nextStop, nextLevel, Math.random, rules));
  };

  useEffect(() => {
    void flushPendingGameEvents();
    void readLocalStarsToday(childId).then((stars) => setTodayEarned(stars.earned));
    return () => stopSpeaking();
  }, [childId]);

  const plannedMinutes = focus?.plannedMinutes ?? null;
  const onSession = focus?.onSession;
  const onStars = focus?.onStars;

  // Hand to Rick: the play session starts when the phone is handed over.
  useEffect(() => {
    if (!locked) return;
    if (catalog.isPending) return;
    if (catalogStatus && catalogStatus !== 'live' && !comingSoonLocalPlay(slug, catalogStatus) && !alwaysLocalPlay(slug)) {
      onSession?.(null, playNow());
      return;
    }
    let alive = true;
    session.current = null;
    const startedAt = playNow();
    const pending = comingSoonLocalPlay(slug, catalogStatus) || alwaysLocalPlay(slug)
      ? Promise.resolve(beginLocalPlaySession())
      : beginPlaySession(childId, slug, { mode: 'hand_to_child', plannedMinutes });
    pending
      .then((started) => {
        if (!alive) return;
        session.current = started;
        rememberPlaySession(started);
        setSessionReady(true);
        onSession?.(started, startedAt);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (isGameNotLive(error)) setNotLive(true);
        setSessionReady(true);
        onSession?.(null, startedAt);
      });
    return () => {
      alive = false;
    };
  }, [childId, slug, locked, plannedMinutes, onSession, catalog.isPending, catalogStatus]);

  useEffect(() => {
    onStars?.(sessionStars);
  }, [sessionStars, onStars]);

  const say = useCallback((line: string) => {
    speak(line);
  }, []);

  useEffect(() => {
    if (phase !== 'question' || paused || solved || !question) return;
    say(spokenLine);
  }, [phase, index, paused, solved, question, say, spokenLine, isCount, countPhase]);

  const refreshStars = () => {
    void client.invalidateQueries({ queryKey: keys.gamesCatalog(childId) });
    void client.invalidateQueries({ queryKey: keys.gamesStarsToday(childId) });
    void client.invalidateQueries({ queryKey: keys.gamesDetail(slug, childId) });
    void client.invalidateQueries({ queryKey: keys.gamesPath(childId, slug) });
  };

  const resetQuestion = () => {
    setPhonicsTrace(false);
    setStagePrompt('');
    setPickedId(null);
    setSolved(false);
    setTryAgain(false);
    setHintOn(false);
    setStarPop(null);
    hinted.current = false;
    missCount.current = 0;
    setHopNow(false);
  };

  const begin = async () => {
    if (catalog.isPending) return;
    if (detail.isPending) return;
    if (isCount) rememberCountStops(detail.data?.stops);
    rememberGamePacks(detail.data?.packs);
    if (catalogNotLive) {
      setNotLive(true);
      return;
    }
    if (!locked || !session.current || session.current.ended) {
      try {
        session.current = localPicturePlay
          ? beginLocalPlaySession()
          : await beginPlaySession(
              childId,
              slug,
              locked ? { mode: 'hand_to_child', plannedMinutes: focus?.plannedMinutes ?? null } : undefined,
            );
        rememberPlaySession(session.current);
        if (locked) onSession?.(session.current, playNow());
      } catch (error) {
        if (isGameNotLive(error)) {
          setNotLive(true);
          return;
        }
        throw error;
      }
    }
    setIndex(0);
    setSessionStars(0);
    setRoundStars(0);
    setAnsweredInRound(0);
    if (isCount) {
      const local = await readCountProgress(childId);
      const progress = detail.data?.progress;
      const currentStop = progress?.current_stop || local.current_stop || 1;
      const chosen = stop ?? currentStop;
      const nudge = await readLevelNudge(childId, slug);
      const level = applyLevelNudge(chosen === currentStop ? progress?.current_level || local.current_level || 1 : 1, nudge);
      if (nudge) {
        if (chosen === currentStop) await writeCountLevel(childId, level);
        await writeLevelNudge(childId, slug, 0);
      }
      setReplaying(chosen !== currentStop);
      usedKeys.current = new Set();
      playStopRef.current = chosen;
      playLevelRef.current = level;
      setPlayStop(chosen);
      setPlayLevel(level);
      beginCountTeach(chosen, level);
      setPhase('question');
    } else {
      const nudge = await readLevelNudge(childId, slug);
      const base = await readGameLevel(childId, slug, detail.data?.progress.current_level);
      const level = applyLevelNudge(base, nudge);
      if (nudge) {
        await writeGameLevel(childId, slug, level);
        await writeLevelNudge(childId, slug, 0);
      }
      setPlayLevel(level);
      previousRoundKeys.current = [];
      dealRound(level, false);
      setPhase('question');
    }
    resetQuestion();
  };

  const start = async () => {
    if (startPending.current) return;
    startPending.current = true;
    setStarting(true);
    setFailure(false);
    try {
      await begin();
    } catch {
      setFailure(true);
    } finally {
      startPending.current = false;
      setStarting(false);
    }
  };

  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  useEffect(() => {
    if (!isCount || stop == null || locked) return;
    if (phase !== 'start') return;
    if (catalog.isPending || detail.isPending) return;
    void startRef.current();
  }, [isCount, stop, locked, phase, catalog.isPending, detail.isPending]);

  const submitAnswer = async (
    correct: boolean,
    questionKey: string,
    advanceOnCorrect: boolean,
    round?: { countRound?: boolean; awardStars?: boolean },
  ) => {
    if (!question || (!isCount && !current) || solved || busy.current || paused || catalogNotLive) return;
    if (session.current?.ended) { setFailure(true); return; }
    busy.current = true;
    setSaving(true);
    setTryAgain(!correct);
    const countsRound = correct && (round?.countRound ?? advanceOnCorrect);
    if (countsRound) setSolved(true);
    try {
      if (!session.current) {
        try {
          session.current =
            currentPlaySession() ?? (localPicturePlay ? beginLocalPlaySession() : await beginPlaySession(childId, slug));
          rememberPlaySession(session.current);
        } catch (error) {
          if (isGameNotLive(error)) {
            setNotLive(true);
            return;
          }
          throw error;
        }
      }
      if (session.current.ended) { setFailure(true); resetQuestion(); return; }
      const outcome = await recordAnswer(session.current, childId, {
        client_event_id: newClientId(),
        question_key: questionKey,
        round_step: answeredInRound + 1,
        stop_index: questionStop,
        level: questionLevel,
        correct,
        used_hint: hinted.current,
        answered_at: new Date().toISOString(),
      }, {
        awardStars: content?.earnsStars === false ? false : round?.awardStars,
        countRound: countsRound,
        roundSize,
        roundStep: answeredInRound + 1,
      });
      if (session.current.ended) { setFailure(true); resetQuestion(); return; }
      let stopOpened = isCount ? outcome.stopOpened ?? null : null;
      if (isCount && !replaying) {
        let nextStop = playStopRef.current;
        let nextLevel = playLevelRef.current;
        if (outcome.progress) {
          await syncCountProgressFromServer(childId, outcome.progress, correct, hinted.current);
          nextStop = outcome.progress.current_stop || nextStop;
          nextLevel = outcome.progress.current_level || nextLevel;
          if (nextStop > playStopRef.current) stopOpened = nextStop;
        } else {
          const local = await recordLocalCountAnswer(childId, correct, hinted.current, playStopRef.current, countsRound && answeredInRound + 1 === roundSize);
          stopOpened = local.stop_opened ?? (local.progress.current_stop > playStopRef.current ? local.progress.current_stop : null);
          nextStop = local.progress.current_stop;
          nextLevel = local.progress.current_level;
        }
        if (stopOpened) {
          playStopRef.current = stopOpened;
          playLevelRef.current = 1;
          setPlayStop(stopOpened);
          setPlayLevel(1);
          usedKeys.current = new Set();
        } else {
          playLevelRef.current = nextLevel;
          setPlayLevel(nextLevel);
        }
      }
      setTodayEarned(outcome.starsToday.earned);
      setSessionStars((value) => value + outcome.starsAwarded);
      setRoundStars((value) => value + outcome.starsAwarded);
      const answered = countsRound ? answeredInRound + 1 : answeredInRound;
      if (countsRound) {
        setAnsweredInRound(answered);
        setStarPop(outcome.starsAwarded);
        say(('success' in question && question.success) || 'Well done.');
      }
      if (stopOpened) {
        const finished = countStopByIndex(Math.max(1, stopOpened - 1));
        setOpenedStop(stopOpened);
        setAdvance(() => () => {
          setPhase('stopOpen');
          say(`You finished ${finished.title}! Stop ${stopOpened} is open!`);
        });
      } else if (countsRound && answered >= roundSize) {
        if (!isCount) await writeGameLevel(childId, slug, Math.min(3, playLevel + 1));
        setAdvance(() => () => {
          setPhase('roundDone');
          say(`Level ${questionLevel} complete!`);
        });
      } else if (countsRound) {
        setAdvance(() => () => {
          if (isCount) {
            const nextStop = playStopRef.current;
            const nextLevel = playLevelRef.current;
            let nextPhase: 'guided' | 'play' = 'play';
            if (countPhase === 'guided') {
              guidedAnswered.current += 1;
              nextPhase = guidedAnswered.current < COUNT_GUIDED_SIZE ? 'guided' : 'play';
            }
            dealCountQuestion(nextStop, nextLevel, nextPhase);
          } else {
            setIndex(index + 1);
          }
          resetQuestion();
        });
      }
    } catch {
      // A finished board cannot submit again. Offer a fresh attempt on the same task.
      setFailure(true);
      resetQuestion();
    } finally {
      setSaving(false);
      busy.current = false;
    }
  };

  const choose = async (choiceId: string) => {
    if (!pickQuestion || solved || busy.current || paused) return;
    if (isCount && countPhase === 'teach') return;
    if (isCount && countPhase === 'guided' && !countUnlocked) return;
    if (isHopGame && hopNow) return;
    const correct = choiceId === pickQuestion.answerId;
    setPickedId(choiceId);
    if (!correct) {
      missCount.current += 1;
      if (missCount.current >= 2) {
        hinted.current = true;
        setHintOn(true);
        if (isRhymeGame) {
          const words = [pickQuestion.cue, ...pickQuestion.choices.map((choice) => choice.label)].filter(Boolean).join('. ');
          say(words || pickQuestion.hint);
        } else {
          say(pickQuestion.hint);
        }
      }
      await submitAnswer(false, pickQuestion.key, true);
      return;
    }
    if (soundLetter && !phonicsTrace) {
      setTryAgain(false);
      setHintOn(false);
      setPhonicsTrace(true);
      return;
    }
    if (isHopGame) {
      setHopNow(true);
      return;
    }
    await submitAnswer(true, pickQuestion.key, true);
  };

  const finishOrder = async () => {
    if (!question || !isOrderQuestion(question) || solved) return;
    await submitAnswer(true, question.key, true);
  };

  const missOrder = async () => {
    if (!question || !isOrderQuestion(question) || solved) return;
    await submitAnswer(false, `${question.key}-miss`, false, { countRound: false });
    setHintOn(true);
    hinted.current = true;
    say(question.hint);
  };

  const showHint = () => {
    if (!question || solved) return;
    if (phonicsTrace || stagePrompt) {
      setHintOn(true);
      hinted.current = true;
      say(stagePrompt || 'Follow the green dot.');
      return;
    }
    hinted.current = true;
    setHintOn(true);
    if (isRhymeGame && pickQuestion) {
      const words = [pickQuestion.cue, ...pickQuestion.choices.map((choice) => choice.label)].filter(Boolean).join('. ');
      say(words || question.hint);
      return;
    }
    say(question.hint);
  };

  const leave = async () => {
    stopSpeaking();
    if (session.current) await finishPlaySession(session.current, 'completed');
    rememberPlaySession(null);
    refreshStars();
    if (isCount && onBackToPath) {
      onBackToPath(openedStop ?? undefined);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/learn');
  };

  const playAgain = () => {
    setRoundStars(0);
    setAnsweredInRound(0);
    if (isCount) {
      usedKeys.current = new Set();
      setPlayLevel(nextLevel);
      beginCountTeach(playStop, nextLevel);
    } else {
      setPlayLevel(nextLevel);
      dealRound(nextLevel, true);
    }
    resetQuestion();
    setPhase('question');
  };

  const continueAfterStop = () => {
    const next = openedStop ?? playStopRef.current;
    setOpenedStop(null);
    playStopRef.current = next;
    playLevelRef.current = 1;
    setPlayStop(next);
    setPlayLevel(1);
    usedKeys.current = new Set();
    setAnsweredInRound(0);
    setRoundStars(0);
    beginCountTeach(next, 1);
    resetQuestion();
    setPhase('question');
  };

  const seeThePath = () => {
    const glow = openedStop ?? playStopRef.current;
    if (locked) {
      focus?.onGrownUp();
      return;
    }
    if (onBackToPath) {
      void leave();
      return;
    }
    if (session.current) void finishPlaySession(session.current, 'completed');
    rememberPlaySession(null);
    refreshStars();
    router.push({ pathname: '/learn/apple-path', params: { glow: String(glow) } });
  };

  const changeLevel = (next: number) => {
    if (saving || solved || next === playLevel) return;
    playLevelRef.current = next;
    setPlayLevel(next);
    if (isCount) {
      if (!replaying) void writeCountLevel(childId, next);
      usedKeys.current = new Set();
      beginCountTeach(playStop, next);
    } else {
      void writeGameLevel(childId, slug, next);
      dealRound(next, true);
    }
    setAnsweredInRound(0);
    setRoundStars(0);
    resetQuestion();
    setPaused(false);
  };

  const voiceSwitch = (
    <Pressable accessibilityRole="switch" accessibilityLabel="Read questions aloud" accessibilityState={{ checked: readAloud }}
      onPress={() => setReadAloud(value => !value)}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 20, paddingHorizontal: 18, minHeight: 48, backgroundColor: readAloud ? '#D7EFE4' : '#FFF4DC' }}>
      <Icon name="sound-on" size={20} color="#4A412F" />
      <Text style={{ ...geist('600'), fontSize: 16, color: '#4A412F' }}>Read aloud · {readAloud ? 'On' : 'Off'}</Text>
    </Pressable>
  );

  if (notLive || catalogNotLive || !content) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: insets.top + 20, paddingHorizontal: 24, gap: 12 }}>
        <Text style={{ ...geist('700'), fontSize: 24, color: parent.color.ink }}>This game is not ready yet</Text>
        <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink2 }}>
          {notLive || catalogNotLive
            ? 'Coming soon.'
            : 'Coming soon.'}
        </Text>
        {locked ? (
          <Pressable accessibilityRole="button" onPress={() => focus?.onGrownUp()} style={{ marginTop: 8 }}>
            <Text style={{ ...geist('600'), fontSize: 16, color: '#B84E27' }}>Grown-up</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => void leave()} style={{ marginTop: 8 }}>
            <Text style={{ ...geist('600'), fontSize: 16, color: '#B84E27' }}>Back to Games</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <ImageBackground source={topicBackground(topicSlug)} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }} contentFit="cover">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        {locked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grown-up"
            onPress={() => focus?.onGrownUp()}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock-outline" size={20} color="rgba(60,50,40,0.55)" />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Games"
            onPress={() => void leave()}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
            <Icon name="home" size={22} color={parent.color.ink} />
          </Pressable>
        )}
        <View
          accessibilityLabel={`${sessionStars} stars this game, ${todayEarned} of ${DAILY_STAR_CAP} stars today`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF6DF', borderRadius: 22, paddingHorizontal: 14, height: 42, borderWidth: 1, borderColor: '#F1D79A' }}>
          <Image source={gamesStarArt} style={{ width: 22, height: 22 }} contentFit="contain" />
          <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{sessionStars}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={phase !== 'question'}
          accessibilityLabel="Pause"
          onPress={() => {
            stopSpeaking();
            setPaused(true);
          }}
          style={{ opacity: phase === 'question' ? 1 : 0, width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="pause-filled" size={18} color={parent.color.ink} />
        </Pressable>
      </View>

      {failure ? <Pressable accessibilityRole="button" onPress={() => {
        if (session.current?.ended) {
          session.current = null;
          rememberPlaySession(null);
          setPhase('start');
        }
        setFailure(false);
      }} style={{ backgroundColor: '#fff', padding: 12 }}>
        <Text style={{ textAlign: 'center' }}>Couldn’t save. Tap to try this activity again.</Text>
      </Pressable> : null}
      {phase === 'start' ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 14 }}>
          <Image source={pipPointing} style={{ width: 154, height: compactStage ? 132 : 186 }} contentFit="contain" />
          {locked ? (
            <Text style={{ ...geist('700'), fontSize: 32, textAlign: 'center', letterSpacing: -1, color: parent.color.ink }}>Hi {childName}!</Text>
          ) : null}
          {locked ? (
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 22, paddingVertical: 10 }}>
              <Text style={{ ...geist('700'), fontSize: 20, color: '#2E6B3A' }}>Let&apos;s play {displayName || content.name}</Text>
            </View>
          ) : (
            <>
              <Text style={{ ...geist('700'), fontSize: 28, textAlign: 'center', color: parent.color.ink }}>{displayName || content.name}</Text>
              <Text style={{ ...geist('400'), fontSize: 16, color: parent.color.ink2, textAlign: 'center' }}>
                Play together with {childName}. Tap the speaker to listen.
              </Text>
            </>
          )}
          {voiceSwitch}
          <Pressable
            accessibilityRole="button"
            disabled={starting || !sessionReady || catalog.isPending || detail.isPending}
            accessibilityLabel="Start"
            onPress={() => void start()}
            style={{ marginTop: 8, height: 56, paddingHorizontal: 44, borderRadius: 28, backgroundColor: locked ? '#3E8E5A' : parent.color.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 18, color: locked ? '#FFFFFF' : parent.color.ink }}>{starting || !sessionReady || catalog.isPending || detail.isPending ? 'Getting ready…' : '▶  Start'}</Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {phase === 'question' && question ? (
        <View style={{ flex: 1, paddingHorizontal: 18 }}>
          <Trail interest={interest} level={questionLevel} total={roundSize} done={answeredInRound}
            teach={isCount && countPhase === 'teach'} />
          <ScrollView
            key={`${question.key}-${index}-${failure}`}
            pointerEvents={saving || paused || solved || failure ? 'none' : 'auto'}
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}>
          {focus?.warning ? (
            <View
              pointerEvents="none"
              accessibilityLiveRegion="polite"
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Listen. ${spokenLine}`}
            onPress={() => speak(spokenLine, { force: true })}
            style={{
              marginTop: 12,
              alignSelf: 'center',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              maxWidth: '100%',
              backgroundColor: hintOn ? '#FFF3D1' : '#FFFFFF',
              borderRadius: 24,
              paddingHorizontal: 18,
              paddingVertical: 12,
              borderWidth: hintOn ? 2 : 1,
              borderColor: hintOn ? '#E8B84A' : parent.color.border,
              ...shadow('e1'),
            }}>
            <View style={{ flexShrink: 0 }}>
              <Icon name="sound-on" size={18} color={parent.color.ink2} />
            </View>
            <Text style={{ ...geist('700'), fontSize: compactStage ? 18 : 22, color: parent.color.ink, flexShrink: 1 }}>{spokenLine || question.prompt}</Text>
          </Pressable>

          {phonicsTrace && pickQuestion ? (
            <TraceEngine strokes={letterStrokes(soundLetter)} label={soundLetter} guide={playLevel === 1 ? 'full' : 'light'}
              paused={paused} hintOn={hintOn} onComplete={() => void submitAnswer(true, pickQuestion.key, true)} />
          ) : <>
          {soundLetter && playLevel < 3 ? (
            <Text style={{ ...geist('700'), alignSelf: 'center', fontSize: 54, color: '#713B24' }}>{soundLetter}</Text>
          ) : null}
          {pickQuestion?.scene && pickQuestion.scene.kind !== 'stones' && !isBowlGame && !isHopGame && !isPicnicGame && !isShareGame && !isBalanceGame && !isShopGame ? (
            <MathsSceneView scene={pickQuestion.scene} />
          ) : null}
          {isShareGame && shareScene ? (
            <ShareBoard key={`${pickQuestion?.key}-${index}`} total={shareScene.total} friends={shareScene.friends} treat={shareScene.treat} paused={paused} />
          ) : null}
          {isBalanceGame && balanceScene ? <BalanceBoard left={balanceScene.left} right={balanceScene.right} solved={solved} /> : null}
          {isShopGame && shopScene ? <ShopBoard scene={shopScene} /> : null}
          {isSpellingGame && pickQuestion ? (
            <SpellingBoard
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}
          {isRhymeGame && pickQuestion ? (
            <RhymeBoard
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}
          {isBigSmallGame && pickQuestion ? (
            <LetterMatchBoard
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}
          {isHopGame && hopScene && pickQuestion ? (
            <NumberHopBoard
              key={`${pickQuestion.key}-${index}`}
              start={hopScene.start}
              hop={hopScene.hop}
              land={hopScene.land}
              stones={hopScene.stones}
              hopNow={hopNow}
              paused={paused}
              hintOn={hintOn}
              onHopDone={() => void submitAnswer(true, pickQuestion.key, true)}
            />
          ) : null}
          {isPicnicGame && picnicScene ? <PicnicBoard key={`${pickQuestion?.key}-${index}`} scene={picnicScene} paused={paused} /> : null}
          {isBowlGame && bowlScene ? (
            <BowlBoard
              key={pickQuestion?.key}
              left={bowlScene.left}
              right={bowlScene.right}
              hintOn={hintOn}
              answerId={pickQuestion?.answerId ?? ''}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}
          {pickQuestion?.heroes && pickQuestion.heroes.length > 0 && !customLetterBoard && !customPictureBoard ? (
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              {pickQuestion.heroes.map((hero, heroIndex) => {
                const heroes = pickQuestion.heroes ?? [];
                const wide = heroes.length === 1;
                const scene = heroIndex === 0 && heroes.length > 1;
                return (
                  <Image
                    key={`hero-${heroIndex}`}
                    source={hero}
                    style={{
                      width: wide ? 220 : scene ? 140 : 64,
                      height: wide ? 140 : scene ? 100 : 64,
                    }}
                    contentFit="contain"
                  />
                );
              })}
            </View>
          ) : null}
          {pickQuestion?.heroColor ? (
            <View accessible accessibilityLabel="Colour to match" style={{ width: 110, height: 110, borderRadius: 55, borderWidth: 5, borderColor: 'white', alignSelf: 'center', marginTop: 12, backgroundColor: pickQuestion.heroColor }} />
          ) : null}
          {pickQuestion?.hero && !customLetterBoard && !customPictureBoard ? (
            <Image
              accessible accessibilityLabel={pickQuestion.word ?? pickQuestion.prompt}
              source={pickQuestion.hero}
              style={{
                width: pickQuestion.hero && !pickQuestion.heroes ? 160 : 88,
                height: pickQuestion.hero && !pickQuestion.heroes ? 160 : 88,
                alignSelf: 'center',
                marginTop: 12,
              }}
              contentFit="contain"
            />
          ) : null}

          {pickQuestion?.scene?.kind === 'stones' && playLevel === 1 ? (
            <View style={{ flexDirection: 'row', alignSelf: 'center', gap: 12, marginTop: 12 }}>
              {pickQuestion.choices.map(choice => (
                <View key={choice.id} style={{ width: 110, flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }}>
                  {Array.from({ length: Number(choice.id) }, (_, i) => (
                    <Image key={i} accessible accessibilityLabel="Apple" source={require('../../../../assets/optimized/games/item-apple.webp')}
                      style={{ width: 32, height: 32 }} contentFit="contain" />
                  ))}
                </View>
              ))}
            </View>
          ) : null}
          {isCount && countQuestion ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12 }}>
              {countPhase === 'teach' ? (
                <Image source={pipPointing} style={{ width: compactStage ? 64 : 78, height: compactStage ? 80 : 96 }} contentFit="contain" />
              ) : null}
              <View
                style={{
                  alignItems: 'center',
                  alignSelf: 'center',
                  backgroundColor: 'rgba(255, 252, 244, 0.88)',
                  borderRadius: 24,
                  borderWidth: 1,
                  borderColor: '#E8D7B8',
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  maxWidth: '100%',
                  flexShrink: 1,
                }}>
                {countQuestion.visual.kind === 'group' && countQuestion.visual.count <= 10 && (hintOn || countPhase === 'teach') ?
                  <PipSpikes value={countQuestion.visual.count} /> : null}
                <CountVisualView
                  key={`${countQuestion.key}-${countPhase}`}
                  visual={countQuestion.visual}
                  hintOn={hintOn}
                  answerId={countQuestion.answerId}
                  mode={countPhase}
                  paused={paused}
                  onPick={(id) => void choose(id)}
                  onCountComplete={() => setCountUnlocked(true)}
                  onTeachReady={() => setTeachReady(true)}
                />
              </View>
            </View>
          ) : null}
          {isCount && countPhase === 'teach' && teachReady ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Your turn"
              onPress={() => {
                const resume = resumeCount.current;
                resumeCount.current = null;
                if (resume) {
                  setCountQuestion(resume.question);
                  setCountPhase(resume.phase);
                  setCountUnlocked(resume.unlocked);
                  setTeachReady(false);
                  return;
                }
                usedKeys.current = new Set();
                dealCountQuestion(playStopRef.current, playLevelRef.current, 'guided');
                resetQuestion();
              }}
              style={{
                marginTop: 14,
                alignSelf: 'center',
                height: 52,
                paddingHorizontal: 28,
                borderRadius: 26,
                backgroundColor: '#3E8E5A',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('700'), fontSize: 18, color: '#FFFFFF' }}>Your turn!</Text>
            </Pressable>
          ) : null}

          {question && isShapeQuestion(question) ? (
            <ShapeMatchBoard
              key={question.key}
              question={question}
              hintOn={hintOn}
              paused={paused}
              locked={solved}
              onMiss={() => void submitAnswer(false, `${question.key}-miss`, false)}
              onFoundAll={() => void submitAnswer(true, question.key, true)}
            />
          ) : null}

          {question && isOrderQuestion(question) ? (
            slug === 'build-a-word' ? (
              <WordBuilderBoard
                key={question.key}
                question={question}
                hintOn={hintOn}
                paused={paused}
                onWrong={() => void missOrder()}
                onComplete={() => void finishOrder()}
              />
            ) : (
              <DayOrderBoard
                key={question.key}
                question={question}
                hintOn={hintOn}
                paused={paused}
                onWrong={() => void missOrder()}
                onComplete={() => void finishOrder()}
              />
            )
          ) : null}

          {slug === 'trace-numbers' && pickQuestion ? (
            <TraceNumbersBoard
              key={`${pickQuestion.key}-${index}`}
              value={Number(pickQuestion.answerId)}
              guide={playLevel === 1 ? 'full' : playLevel === 2 ? 'light' : 'minimal'}
              hintOn={hintOn}
              paused={paused}
              objectIndex={index}
              onPrompt={setStagePrompt}
              onComplete={() => void submitAnswer(true, pickQuestion.key, true)}
            />
          ) : null}

          {question && isTraceQuestion(question) ? (
            <TraceBoard
              onPrompt={setStagePrompt}
              key={question.key}
              question={question}
              hintOn={hintOn}
              paused={paused}
              onComplete={() => void submitAnswer(true, question.key, true)}
            />
          ) : null}

          {question && isMazeQuestion(question) ? (
            <MazeBoard
              key={question.key}
              question={question}
              hintOn={hintOn}
              paused={paused}
              onComplete={() => void submitAnswer(true, question.key, true)}
            />
          ) : null}

          {question && isPairsQuestion(question) ? (
            <MemoryGardenBoard
              key={question.key}
              question={question}
              hintOn={hintOn}
              paused={paused}
              locked={solved}
              onMatch={(matchedPairs, totalPairs) => {
                setTryAgain(false);
                if (matchedPairs === totalPairs) void submitAnswer(true, question.key, true);
              }}
              onMismatch={() => setTryAgain(true)}
            />
          ) : null}

          {pickQuestion?.look === 'letters' && !customLetterBoard ? (
            <LetterSoundChoices
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}

          {isFloatGame && pickQuestion ? (
            <FloatSinkBoard
              key={pickQuestion.key}
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}

          {isNextGame && pickQuestion ? (
            <NextPatternBoard
              key={pickQuestion.key}
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}

          {pickQuestion?.look === 'pictures' && !customPictureBoard ? (
            <PictureChoices
              question={pickQuestion}
              hintOn={hintOn}
              pickedId={pickedId}
              solved={solved}
              tryAgain={tryAgain}
              paused={paused}
              onPick={(id) => void choose(id)}
            />
          ) : null}

          {pickQuestion && slug !== 'trace-numbers' && !isNextGame && !isFloatGame && pickQuestion.look !== 'letters' && pickQuestion.look !== 'pictures' && !isBowlGame && !(isCount && (countPhase === 'teach' || (countPhase === 'guided' && !countUnlocked) || countQuestion?.visual.kind === 'baskets')) ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: compactStage ? 12 : 20, flexWrap: 'wrap' }}>
            {pickQuestion.choices.map((choice) => {
              const isAnswer = choice.id === pickQuestion.answerId;
              const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
              const dim = pickedId === choice.id && tryAgain && !solved;
              const numberTile = isCount || pickQuestion.look === 'maths';
              const letterTile = !choice.art && choice.label.length <= 2;
              return (
                <LargeTile
                  key={choice.id}
                  label={choice.label}
                  quantity={numberTile && /^\d+$/.test(choice.label) ? Number(choice.label) : undefined}
                  art={choice.art}
                  highlight={highlight}
                  dim={dim}
                  fontSize={numberTile || letterTile ? 32 : 28}
                  minSize={numberTile || letterTile ? 80 : 72}
                  onPress={() => void choose(choice.id)}
                />
              );
            })}
          </View>
          ) : null}

          </>}
          </ScrollView>
          <PlayTools
            interest={interest}
            message={solved ? (starPop ? `Well done!  +${starPop} ★` : 'Well done!') : hintOn ? stagePrompt || (phonicsTrace ? 'Follow the green dot.' : question.hint) : tryAgain ? 'Try once more' : ''}
            onHint={showHint}
            onBreak={() => { stopSpeaking(); setPaused(true); setCalm(true); }}
          />
        </View>
      ) : null}

      {phase === 'roundDone' ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 12 }}>
          <Text style={{ ...geist('700'), fontSize: 28, textAlign: 'center', color: '#2E6B3A' }}>{`Level ${questionLevel} complete!`}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF1C9', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8 }}>
            <Text style={{ ...geist('700'), fontSize: 24, color: '#8A5A00' }}>{roundStars}</Text>
            <Image source={gamesStarArt} style={{ width: 28, height: 28 }} contentFit="contain" />
          </View>
          <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>
            {roundStars} {roundStars === 1 ? 'star' : 'stars'} this round · {todayEarned} of {DAILY_STAR_CAP} stars today
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Image source={pipCheering} style={{ width: 120, height: 130 }} contentFit="contain" />
            <Image source={pandaCheering} style={{ width: 120, height: 140 }} contentFit="contain" />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 12, marginTop: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={nextLevelLabel}
              onPress={playAgain}
              style={{ height: 54, paddingHorizontal: 18, borderRadius: 27, backgroundColor: '#286949', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('700'), fontSize: 17, color: '#FFFFFF' }}>▶  {nextLevelLabel}</Text>
            </Pressable>
            {isCount && !locked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Path"
                onPress={seeThePath}
                style={{ height: 54, paddingHorizontal: 18, borderRadius: 27, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: parent.color.border, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('700'), fontSize: 17, color: parent.color.ink }}>Path</Text>
              </Pressable>
            ) : locked ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Home"
                onPress={() => void leave()}
                style={{ height: 54, paddingHorizontal: 18, borderRadius: 27, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: parent.color.border, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('700'), fontSize: 17, color: parent.color.ink }}>Home</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      ) : null}

      {phase === 'stopOpen' ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#BFE3F5', paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, alignItems: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12, borderWidth: 2, borderColor: '#F5C66B' }}>
            <Text style={{ ...geist('700'), fontSize: 26, color: parent.color.ink, textAlign: 'center' }}>
              {`You finished ${countStopByIndex(Math.max(1, (openedStop ?? 2) - 1)).title}!`}
            </Text>
          </View>
          <View style={{ marginTop: 10, backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>{`Stop ${openedStop} is open!`}</Text>
          </View>
          <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF1C9', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 }}>
            <Image source={gamesStarArt} style={{ width: 22, height: 22 }} contentFit="contain" />
            <Text style={{ ...geist('700'), fontSize: 18, color: '#8A5A00' }}>{roundStars} stars this round</Text>
          </View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Image source={pipCheering} style={{ width: 140, height: 180 }} contentFit="contain" />
            <Image source={pandaCheering} style={{ width: 140, height: 180 }} contentFit="contain" />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next stop"
            onPress={continueAfterStop}
            style={{ width: '100%', maxWidth: 340, height: 58, borderRadius: 29, backgroundColor: '#3E8E5A', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 18, color: '#FFFFFF' }}>Next stop</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={locked ? 'Grown-up' : 'See the path'}
            onPress={seeThePath}
            style={{ marginTop: 10, width: '100%', maxWidth: 340, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#F5C66B', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 17, color: parent.color.ink }}>{locked ? 'Grown-up' : 'See the path'}</Text>
          </Pressable>
        </View>
      ) : null}

      {pauseMenu && !calm ? (
        <ScrollView accessibilityViewIsModal style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(40,34,26,0.45)' }}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#FFFDF8', borderRadius: 28, padding: 20, alignItems: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>Paused · Level {playLevel}</Text>
            {voiceSwitch}
            <ThemePicker value={interest} onChange={value => {
              setInterest(value);
              void writeDeviceJson(themeKey, value);
            }} />
            {isCount ? (
              <Pressable
                accessibilityRole="button"
                disabled={saving || solved}
                accessibilityLabel="Watch Pip"
                onPress={() => {
                  if (countQuestion && countPhase !== 'teach') {
                    resumeCount.current = { question: countQuestion, phase: countPhase, unlocked: countUnlocked };
                  }
                  setCountPhase('teach');
                  setTeachReady(false);
                  setCountUnlocked(false);
                  setCountQuestion(countTeachQuestion(playStop, playLevel, Math.random, detail.data?.stops.find((row) => row.index === playStop)?.rules));
                  setPaused(false);
                }}
                style={{ marginTop: 12, width: '100%', height: 48, borderRadius: 18, backgroundColor: '#FFF3D1', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: '#6B4A12' }}>Watch Pip</Text>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 10, width: '100%' }}>
              <Pressable
                accessibilityRole="button"
                disabled={saving || solved || playLevel === 1}
                accessibilityLabel="Easier"
                onPress={() => changeLevel(playLevel - 1)}
                style={{ opacity: saving || solved || playLevel === 1 ? .5 : 1, flex: 1, height: 52, borderRadius: 18, backgroundColor: '#FFF3D1', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: '#6B4A12' }}>Easier</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving || solved || playLevel === 3}
                accessibilityLabel="Harder"
                onPress={() => changeLevel(playLevel + 1)}
                style={{ opacity: saving || solved || playLevel === 3 ? .5 : 1, flex: 1, height: 52, borderRadius: 18, backgroundColor: '#D7EFE4', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: '#2E6B3A' }}>Harder</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 16, width: '100%' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Keep playing"
                onPress={() => setPaused(false)}
                style={{ flex: 1, height: 96, borderRadius: 22, backgroundColor: '#E9854A', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icon name="play-filled" size={22} color="#FFFFFF" />
                <Text style={{ ...geist('700'), fontSize: 15, color: '#FFFFFF' }}>Keep playing</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Listen"
                onPress={() => {
                  setPaused(false);
                  if (question && !readAloud) speak(spokenLine, { force: true });
                }}
                style={{ flex: 1, height: 96, borderRadius: 22, backgroundColor: '#FFF3D1', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icon name="sound-on" size={22} color="#8A5A00" />
                <Text style={{ ...geist('700'), fontSize: 15, color: '#6B4A12' }}>Listen</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, width: '100%' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Calm"
                onPress={() => setCalm(true)}
                style={{ flex: 1, height: 96, borderRadius: 22, backgroundColor: '#D7EFE4', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Image source={calmCloud} style={{ width: 36, height: 36 }} contentFit="contain" />
                <Text style={{ ...geist('700'), fontSize: 15, color: '#2E6B3A' }}>Calm</Text>
              </Pressable>
              {locked ? (
                <View style={{ flex: 1 }} />
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Home"
                  onPress={() => void leave()}
                  style={{ flex: 1, height: 96, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: parent.color.border, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Icon name="home" size={20} color={parent.color.ink} />
                  <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>Home</Text>
                </Pressable>
              )}
            </View>
          </View>
        </ScrollView>
      ) : null}
      {calm ? (
        <CalmBreathe
          onDone={() => {
            setCalm(false);
            setPaused(false);
          }}
        />
      ) : null}
    </ImageBackground>
  );
}
