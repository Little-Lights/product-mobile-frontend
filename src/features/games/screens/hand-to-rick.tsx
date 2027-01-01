import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { DarkButton, LockNav } from '@/features/games/components/code-pad';
import { gameTileSource } from '@/features/games/lib/art';
import { hasCode } from '@/features/games/lib/grown-up-code';
import {
  clampPlayMinutes,
  DEFAULT_PLAY_MINUTES,
  loadDefaultPlayTime,
  PLAY_TIME_MAX,
  PLAY_TIME_MIN,
  PLAY_TIME_STEP,
  saveDefaultPlayTime,
  type PlayTimeChoice,
} from '@/features/games/lib/play-time';
import { gameIsPlayable } from '@/features/games/lib/local-play';
import { useChildFirstName } from '@/features/games/screens/games-tab';
import { useSession } from '@/providers/session-provider';
import { getSkill } from '@/api/endpoints/learning';
import { keys } from '@/queries/keys';
import { useGamesCatalog } from '@/queries/use-games';
import { useQuery } from '@tanstack/react-query';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

function Pill({
  label,
  selected,
  onPress,
  flex,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  flex: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex,
        height: 52,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? '#FEF3D7' : parent.color.surface,
        borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? '#E0A93E' : '#DDD5C7',
        opacity: pressed ? 0.85 : 1,
      })}>
      <Text style={{ ...geist(selected ? '700' : '600'), fontSize: 15.5, color: parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}

function RoundStep({ label, sign, disabled, onPress }: { label: string; sign: '−' | '+'; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#F6F3ED',
        borderWidth: 1,
        borderColor: parent.color.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}>
      <Text style={{ ...geist('500'), fontSize: 32, lineHeight: 38, color: parent.color.ink }}>{sign}</Text>
    </Pressable>
  );
}

/** The custom play time sheet: 5 to 60 minutes in 5-minute steps. */
export function CustomPlayTimeSheet({
  visible,
  initial,
  onClose,
  onSet,
}: {
  visible: boolean;
  initial: number;
  onClose: () => void;
  onSet: (minutes: number) => void;
}) {
  const [value, setValue] = useState(clampPlayMinutes(initial));
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setValue(clampPlayMinutes(initial));
  }
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ paddingHorizontal: 4, paddingBottom: 8 }}>
        <Text style={{ ...geist('700'), fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: parent.color.ink, textAlign: 'center' }}>
          Choose play time
        </Text>
        <Text style={{ ...geist('400'), fontSize: 14.5, lineHeight: 20, color: parent.color.ink2, textAlign: 'center', marginTop: 6 }}>
          Pick any time from 5 to 60 minutes.
        </Text>
        <View style={{ marginTop: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <RoundStep
            label="5 minutes less"
            sign="−"
            disabled={value <= PLAY_TIME_MIN}
            onPress={() => setValue((v) => clampPlayMinutes(v - PLAY_TIME_STEP))}
          />
          <View style={{ width: 132, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 }}>
            <Text style={{ ...geist('600'), fontSize: 56, lineHeight: 62, letterSpacing: -1.6, color: parent.color.ink }}>{value}</Text>
            <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink2 }}>min</Text>
          </View>
          <RoundStep
            label="5 minutes more"
            sign="+"
            disabled={value >= PLAY_TIME_MAX}
            onPress={() => setValue((v) => clampPlayMinutes(v + PLAY_TIME_STEP))}
          />
        </View>
        <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, textAlign: 'center', marginTop: 14 }}>
          5–60 minutes · 5-minute steps
        </Text>
        <View style={{ marginTop: 26 }}>
          <DarkButton label={`Set ${value} min`} onPress={() => onSet(value)} />
        </View>
      </View>
    </BottomSheet>
  );
}

/** Play time choices: 10, 15, 20, a custom time, or until the game ends. */
export function PlayTimeChoices({
  choice,
  customMinutes,
  onPick,
  onCustom,
  childName,
  untilLabel = 'Until the game ends',
}: {
  choice: PlayTimeChoice;
  customMinutes: number;
  onPick: (choice: PlayTimeChoice) => void;
  onCustom: () => void;
  childName: string;
  untilLabel?: string;
}) {
  const minutes = choice.minutes;
  const customSelected = minutes != null && ![10, 15, 20].includes(minutes);
  return (
    <View>
      <Text style={{ ...geist('700'), fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: parent.color.ink }}>
        How long can {childName} play?
      </Text>
      <View style={{ marginTop: 14, flexDirection: 'row', gap: 10 }}>
        {[10, 15, 20].map((m) => (
          <Pill key={m} label={`${m} min`} selected={minutes === m} flex={1} onPress={() => onPick({ minutes: m })} />
        ))}
      </View>
      <View style={{ marginTop: 10, flexDirection: 'row', gap: 10 }}>
        <Pill
          label={customSelected ? `${minutes} min` : 'Custom'}
          selected={customSelected}
          flex={1}
          onPress={onCustom}
        />
        <Pill label={untilLabel} selected={minutes == null} flex={2} onPress={() => onPick({ minutes: null })} />
      </View>
    </View>
  );
}

/**
 * "Ready to hand to Rick": pick the play time, then lock and hand over.
 * With no game (from Settings) it only changes the default play time.
 */
export function HandToRickScreen({
  slug: slugParam,
  topic: topicParam,
  lessonId: lessonIdParam,
  settingsOnly,
}: {
  slug?: string | string[];
  topic?: string | string[];
  lessonId?: string | string[];
  settingsOnly?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = useChildFirstName() || 'your child';
  const slug = settingsOnly ? '' : first(slugParam);
  const topicParamName = first(topicParam);
  const lessonId = Number(first(lessonIdParam) || '');
  const isLesson = Number.isInteger(lessonId) && lessonId > 0;
  const catalog = useGamesCatalog(childId);
  const lesson = useQuery({
    queryKey: keys.skill(lessonId),
    queryFn: ({ signal }) => getSkill(lessonId, signal),
    enabled: isLesson,
  });

  const findGame = () => {
    for (const topic of catalog.data?.topics ?? []) {
      const game = topic.games.find((g) => g.slug === slug);
      if (game) return { game, topicName: topic.name };
    }
    return null;
  };
  const found = findGame();

  const [ready, setReady] = useState(settingsOnly === true);
  const [choice, setChoice] = useState<PlayTimeChoice>({ minutes: DEFAULT_PLAY_MINUTES });
  const [customMinutes, setCustomMinutes] = useState(25);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // No grown-up code yet: make one first, then come back here.
  useEffect(() => {
    if (settingsOnly) return;
    let alive = true;
    void hasCode().then((has) => {
      if (!alive) return;
      if (!has) {
        router.replace({
          pathname: '/learn/grown-up-code',
          params: isLesson
            ? { mode: 'setup', lesson: String(lessonId) }
            : { mode: 'setup', slug, topic: topicParamName },
        } as unknown as Href);
        return;
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [router, settingsOnly, slug, topicParamName, isLesson, lessonId]);

  useEffect(() => {
    let alive = true;
    void loadDefaultPlayTime().then((saved) => {
      if (!alive) return;
      setChoice(saved);
      if (saved.minutes != null && ![10, 15, 20].includes(saved.minutes)) setCustomMinutes(saved.minutes);
    });
    return () => {
      alive = false;
    };
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace((settingsOnly ? '/settings/grown-up-code' : '/(tabs)/learn') as Href);
  };

  const start = async () => {
    if (saving) return;
    if (!settingsOnly && !isLesson && !gameIsPlayable(found?.game.slug ?? '', found?.game.status)) return;
    setSaving(true);
    try {
      await saveDefaultPlayTime(choice);
      if (settingsOnly) {
        goBack();
        return;
      }
      if (isLesson) {
        router.replace({
          pathname: '/learn/play-lesson/[id]',
          params: { id: String(lessonId), minutes: choice.minutes == null ? 'end' : String(choice.minutes) },
        } as unknown as Href);
        return;
      }
      router.replace({
        pathname: '/learn/play/[slug]',
        params: { slug, mode: 'hand_to_child', minutes: choice.minutes == null ? 'end' : String(choice.minutes) },
      } as unknown as Href);
    } finally {
      setSaving(false);
    }
  };

  const game = found?.game ?? null;
  const topicName = topicParamName || found?.topicName || '';
  const art = game ? gameTileSource(game.slug, game.tile_url) : null;
  const kicker = game ? `${topicName} · ${game.is_path ? 'Learning path' : 'Standalone'}`.toUpperCase() : '';
  const detail = game ? game.progress_label || game.short_description : '';

  if (!ready) return <View style={{ flex: 1, backgroundColor: parent.color.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: insets.top, paddingHorizontal: 24 }}>
      <LockNav onBack={goBack} title={settingsOnly ? 'Default play time' : undefined} />
      <View style={{ flex: 1, paddingTop: settingsOnly ? 20 : 24, paddingBottom: Math.max(insets.bottom, 16) + 14 }}>
        <Text style={{ ...geist('700'), fontSize: 28, lineHeight: 34, letterSpacing: -0.7, color: parent.color.ink }}>
          {settingsOnly ? 'Default play time' : `Ready to hand to ${childName}`}
        </Text>
        <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink2, marginTop: 8 }}>
          {settingsOnly
            ? `The time shown first when you hand the phone to ${childName}.`
            : isLesson
              ? 'The phone will lock to this one lesson.'
              : 'The phone will lock to this one game.'}
        </Text>

        {isLesson ? (
          <View
            style={{
              marginTop: 24,
              padding: 16,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 20,
              ...shadow('e1'),
            }}>
            <Text style={{ ...geist('700'), fontSize: 10.5, letterSpacing: 0.5, color: '#B84E27' }}>LESSON · VIDEO + QUIZ</Text>
            <Text style={{ ...geist('700'), fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: parent.color.ink, marginTop: 2 }}>
              {lesson.data?.title?.trim() || 'This lesson'}
            </Text>
          </View>
        ) : game ? (
          <View
            style={{
              marginTop: 24,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              padding: 12,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 20,
              ...shadow('e1'),
            }}>
            <View style={{ width: 112, height: 76, borderRadius: 13, overflow: 'hidden', backgroundColor: parent.color.surface2 }}>
              {art ? <Image source={art} style={{ width: '100%', height: '100%' }} contentFit="cover" contentPosition={{ top: '42%', left: '50%' }} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('700'), fontSize: 10.5, letterSpacing: 0.5, color: '#B84E27' }}>{kicker}</Text>
              <Text style={{ ...geist('700'), fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: parent.color.ink, marginTop: 2 }}>
                {game.name}
              </Text>
              {detail ? (
                <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.ink2, marginTop: 1 }}>{detail}</Text>
              ) : null}
              {game.is_path && game.progress_label ? (
                <View style={{ marginTop: 8, height: 4, borderRadius: 99, backgroundColor: '#EFEAE0', overflow: 'hidden' }}>
                  <View style={{ width: '60%', height: '100%', borderRadius: 99, backgroundColor: parent.color.gold }} />
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {settingsOnly || isLesson || !game || gameIsPlayable(game.slug, game.status) ? (
        <View style={{ marginTop: game || isLesson ? 32 : 28 }}>
          <PlayTimeChoices
            choice={choice}
            customMinutes={customMinutes}
            childName={childName}
            untilLabel={isLesson ? 'Until the lesson ends' : 'Until the game ends'}
            onPick={setChoice}
            onCustom={() => setPickerOpen(true)}
          />
        </View>
        ) : null}

        <View style={{ marginTop: 'auto' }}>
          {!settingsOnly && game && !gameIsPlayable(game.slug, game.status) ? (
            <View
              style={{
                backgroundColor: parent.color.surface2,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 12,
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Coming soon</Text>
              <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, marginTop: 2 }}>
                This game is not ready to play yet.
              </Text>
            </View>
          ) : (
          <DarkButton
            label={settingsOnly ? 'Save' : 'Lock and hand over'}
            disabled={saving}
            onPress={() => void start()}
            icon={settingsOnly ? undefined : <Icon name="lock-outline" size={18} color="#FFFFFF" />}
          />
          )}
          {!settingsOnly && (isLesson || !game || gameIsPlayable(game.slug, game.status)) ? (
            <Text style={{ ...geist('400'), fontSize: 13.5, lineHeight: 19, color: parent.color.ink2, textAlign: 'center', marginTop: 14 }}>
              {isLesson
                ? `${childName} can only watch this lesson.\nYou'll need your code to leave.`
                : `${childName} can only play ${game?.name ?? 'this game'}.\nYou'll need your code to leave.`}
            </Text>
          ) : null}
        </View>
      </View>

      <CustomPlayTimeSheet
        visible={pickerOpen}
        initial={choice.minutes != null && ![10, 15, 20].includes(choice.minutes) ? choice.minutes : customMinutes}
        onClose={() => setPickerOpen(false)}
        onSet={(minutes) => {
          setCustomMinutes(minutes);
          setChoice({ minutes });
          setPickerOpen(false);
        }}
      />
    </View>
  );
}
