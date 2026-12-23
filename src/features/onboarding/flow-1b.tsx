import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, type ReactNode, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

import { getChild, patchChildDetails, type ChildDetailsPatch } from '@/api/endpoints/children';
import { listCategories, listLibrary, listSchedule, scheduleLessonsBulk, type TimeOfDay } from '@/api/endpoints/learning';
import { limits } from '@/api/limits';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import type { CategoryRead, ChildRead, SkillRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import {
  ALL_DAYS,
  PICK_LENGTH,
  PICK_MAX,
  TIMES,
  WEEK,
  exactStoryMatch,
  listLine,
  loveTiles,
  scheduleTitle,
  storyCatalog,
  storyGroups,
  storyMatches,
  strengths,
  talkOptions,
  talkSummary,
  uniqueLabels,
  wordsFor,
  type ChildWords,
  type TimeId,
} from '@/features/onboarding/profile-catalog';
import { questionsLine } from '@/features/learn/catalog';
import { categoryArt, LessonMark } from '@/features/learn/lesson-art';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

const loveArt = {
  'l-dino': require('../../../assets/images/onboarding/l-dino.png'),
  'l-train': require('../../../assets/images/onboarding/l-train.png'),
  'l-cars': require('../../../assets/images/onboarding/l-cars.png'),
  'l-space': require('../../../assets/images/onboarding/l-space.png'),
  'l-animals': require('../../../assets/images/onboarding/l-animals.png'),
  'l-music': require('../../../assets/images/onboarding/l-music.png'),
  'l-water': require('../../../assets/images/onboarding/l-water.png'),
  'l-bubbles': require('../../../assets/images/onboarding/l-bubbles.png'),
  'l-puzzles': require('../../../assets/images/onboarding/l-puzzles.png'),
  'l-blocks': require('../../../assets/images/onboarding/l-blocks.png'),
  'l-drawing': require('../../../assets/images/onboarding/l-drawing.png'),
  'l-stories': require('../../../assets/images/onboarding/l-stories.png'),
  'l-dancing': require('../../../assets/images/onboarding/l-dancing.png'),
  'l-outdoors': require('../../../assets/images/onboarding/l-outdoors.png'),
  'l-swings': require('../../../assets/images/onboarding/l-swings.png'),
  'l-cooking': require('../../../assets/images/onboarding/l-cooking.png'),
  'l-sensory': require('../../../assets/images/onboarding/l-sensory.png'),
  'l-videos': require('../../../assets/images/onboarding/l-videos.png'),
} as const;

const talkArt = {
  'm-sentences': require('../../../assets/images/onboarding/m-sentences.png'),
  'm-words': require('../../../assets/images/onboarding/m-words.png'),
  'm-signs': require('../../../assets/images/onboarding/m-signs.png'),
  'm-pictures': require('../../../assets/images/onboarding/m-pictures.png'),
  'm-aac': require('../../../assets/images/onboarding/m-aac.png'),
  'm-else': require('../../../assets/images/onboarding/m-else.png'),
} as const;

const clockArt = require('../../../assets/images/onboarding/ico-clock.png');
const sproutArt = require('../../../assets/images/onboarding/ico-sprout.png');

const TILES = [parent.tile.butter, parent.tile.peach, parent.tile.sky, parent.tile.sage, parent.tile.lilac];

const lovesHref = '/(setup)/loves' as Href;
const talkHref = '/(setup)/talk' as Href;
const practiceHref = '/(setup)/practice' as Href;
const readyHref = '/(setup)/ready' as Href;
const todayHref = '/(tabs)/today' as Href;
const familyHref = '/(tabs)/family' as Href;
const aboutHref = '/(setup)/about' as Href;

function leave(router: ReturnType<typeof useRouter>, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

function childLabel(child: ChildRead) {
  return firstWord(child.name) || 'your child';
}

async function persistDetails(
  client: ReturnType<typeof useQueryClient>,
  session: ReturnType<typeof useSession>,
  childId: number,
  body: ChildDetailsPatch,
) {
  const saved = await patchChildDetails(childId, body);
  if (
    (body.story !== undefined && saved.story === undefined) ||
    (body.loves !== undefined && saved.loves === undefined) ||
    (body.communication !== undefined && saved.communication === undefined)
  ) {
    throw new ApiError({
      status: 502,
      code: 'bad_response',
      message: 'The server accepted the change but did not return the saved profile fields.',
    });
  }
  client.setQueryData(keys.child(saved.id), saved);
  await session.refreshChildren().catch(() => undefined);
  void client.invalidateQueries({ queryKey: keys.lighthouse(saved.id) });
}

function SetupScreen({
  onBack,
  onSkip,
  footer,
  keyboard,
  children,
}: {
  onBack: () => void;
  onSkip?: () => void;
  footer?: ReactNode;
  keyboard?: boolean;
  children: ReactNode;
}) {
  return (
    <Screen column="onboarding" keyboard={keyboard} footer={footer}>
      <TopBar
        onBack={onBack}
        right={
          onSkip ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip"
              onPress={onSkip}
              hitSlop={8}
              style={{ minWidth: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontFamily.geist500, fontSize: 15, lineHeight: 20, color: parent.color.ink2 }}>
                Skip
              </Text>
            </Pressable>
          ) : undefined
        }
      />
      {children}
    </Screen>
  );
}

function LoadingSetup({ onBack }: { onBack: () => void }) {
  return (
    <Screen column="onboarding">
      <TopBar onBack={onBack} />
      <SkeletonRows rows={4} />
    </Screen>
  );
}

function NeedChild() {
  const router = useRouter();
  return (
    <Screen column="onboarding" footer={<Button label="About your child" onPress={() => router.replace(aboutHref)} />}>
      <TopBar onBack={() => leave(router, aboutHref)} />
      <EmptyState
        title="Add your child first"
        body="Their name is saved with your family. Then you can tell us their story."
      />
    </Screen>
  );
}

function SaveError({ body }: { body: string }) {
  return (
    <View style={{ marginTop: 12, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: parent.color.dangerSoft }}>
      <Text style={{ fontSize: 13.5, lineHeight: 19, color: parent.color.dangerInk }}>{body}</Text>
    </View>
  );
}

function PickChip({
  label,
  selected,
  onPress,
  onLongPress,
  height = 38,
  fontSize = 14.5,
  tick = true,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  height?: number;
  fontSize?: number;
  tick?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        height,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? parent.color.ink : parent.color.border2,
        backgroundColor: selected ? parent.color.ink : parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 15,
        opacity: pressed ? 0.88 : 1,
      })}>
      {selected && tick ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
      <Text variant="chip" style={{ fontSize, color: selected ? '#FFFFFF' : parent.color.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

function AddChip({ label, onPress, height = 38 }: { label: string; onPress: () => void; height?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height,
        borderRadius: 999,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: parent.color.border2,
        backgroundColor: 'transparent',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 15,
        opacity: pressed ? 0.88 : 1,
      })}>
      <Icon name="plus-2" size={15} color={parent.color.ink2} />
      <Text variant="chip" style={{ color: parent.color.ink2 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      style={{
        marginTop: 18,
        marginBottom: 8,
        marginHorizontal: 2,
        fontFamily: fontFamily.geist600,
        fontSize: 13,
        lineHeight: 18,
        letterSpacing: 0.26,
        color: parent.color.ink3,
      }}>
      {children}
    </Text>
  );
}

function useInnerWidth() {
  const layout = useLayout();
  const frame = layout.device === 'tablet' ? Math.min(480, layout.width) : layout.width;
  return frame - layout.pad * 2;
}

function greatHeading(words: ChildWords) {
  if (words.subject === 'they') return 'And what are they great at?';
  return `And what is ${words.subject} great at?`;
}

function greatSheetTitle(words: ChildWords) {
  if (words.subject === 'he') return "Something he's great at";
  if (words.subject === 'she') return "Something she's great at";
  if (words.subject === 'they') return "Something they're great at";
  return `Something ${words.subject} is great at`;
}

function failureText(caught: unknown) {
  return caught instanceof ApiError ? caught.message : messageFor('internal_error');
}

export function StoryScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, aboutHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <StoryBody child={session.activeChild} />;
}

function StoryBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const name = childLabel(child);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const initial = useMemo(() => splitStory(child.story), [child.story]);
  const [picked, setPicked] = useState<string[]>(initial.picked);
  const [extra, setExtra] = useState<string[]>(initial.extra);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const catalog = useMemo(() => [...storyCatalog(), ...extra], [extra]);
  const typed = query.trim().slice(0, PICK_LENGTH);
  const known = exactStoryMatch(catalog, typed);
  const active = focused || typed.length > 0;

  function toggle(item: string) {
    setPicked((current) => {
      if (current.includes(item)) return current.filter((entry) => entry !== item);
      if (current.length >= PICK_MAX) return current;
      return [...current, item];
    });
  }

  function addOwn(raw: string) {
    const label = raw.trim().slice(0, PICK_LENGTH);
    if (!label) {
      searchRef.current?.focus();
      return;
    }
    const match = exactStoryMatch(catalog, label);
    if (match) {
      setPicked((current) => (current.includes(match) || current.length >= PICK_MAX ? current : [...current, match]));
    } else {
      setExtra((current) => (current.some((item) => item.toLowerCase() === label.toLowerCase()) ? current : [...current, label]));
      setPicked((current) => (current.some((item) => item.toLowerCase() === label.toLowerCase()) || current.length >= PICK_MAX ? current : [...current, label]));
    }
    setQuery('');
    setFocused(false);
    Keyboard.dismiss();
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await persistDetails(client, session, child.id, { story: uniqueLabels(picked) });
      router.push(lovesHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  const diagnosed = storyGroups['Diagnosed, or being looked at'].filter((item) => storyMatches(item, query));
  const day = [...storyGroups['Day to day'], ...extra].filter((item, index, list) => {
    return storyMatches(item, query) && list.findIndex((entry) => entry.toLowerCase() === item.toLowerCase()) === index;
  });

  return (
    <SetupScreen
      keyboard
      onBack={() => leave(router, aboutHref)}
      onSkip={() => router.push(lovesHref)}
      footer={<Button label="Continue" loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 4, fontSize: layout.s(26), lineHeight: layout.s(32), letterSpacing: -1 }}>
        What's part of {name}'s story?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        Pick anything that fits, so we can suggest the right activities.
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }}>
        <Icon name="verified-badge-green" size={18} color={parent.color.success} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: '#36643F' }}>
          No diagnosis needed. Pick what you've noticed.
        </Text>
      </View>
      <View
        style={{
          marginTop: 14,
          height: 48,
          borderRadius: 16,
          backgroundColor: focused ? parent.color.surface : parent.color.surface2,
          borderWidth: focused ? 1.5 : 0,
          borderColor: parent.color.ink,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          gap: 10,
          ...(focused ? { boxShadow: '0 0 0 4px rgba(27,24,21,0.07)' } : null),
        }}>
        <Icon name="search" size={19} color={parent.color.ink3} />
        <TextInput
          ref={searchRef}
          value={query}
          onChangeText={(value) => setQuery(value.slice(0, PICK_LENGTH))}
          placeholder="Search, or add your own"
          placeholderTextColor={parent.color.ink3}
          returnKeyType="done"
          onSubmitEditing={() => addOwn(query)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={PICK_LENGTH}
          style={[
            geist('400'),
            {
              flex: 1,
              fontSize: 16,
              color: parent.color.ink,
              paddingVertical: 0,
              ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
            },
          ]}
        />
        {active ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={() => {
              setQuery('');
              setFocused(false);
              searchRef.current?.blur();
            }}>
            <Text variant="label" style={{ fontSize: 15 }}>
              Cancel
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <SaveError body={error} /> : null}
      {typed && !known ? (
        <View style={{ marginTop: 16 }}>
          <AddChip label={`Add “${typed}”`} onPress={() => addOwn(typed)} />
        </View>
      ) : null}
      {diagnosed.length ? (
        <View>
          <SectionLabel>Diagnosed, or being looked at</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {diagnosed.map((item) => (
              <PickChip key={item} label={item} selected={picked.includes(item)} onPress={() => toggle(item)} />
            ))}
          </View>
        </View>
      ) : null}
      {day.length || !active ? (
        <View>
          <SectionLabel>Day to day</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {day.map((item) => (
              <PickChip key={item} label={item} selected={picked.includes(item)} onPress={() => toggle(item)} />
            ))}
            {!active ? <AddChip label="Add your own" onPress={() => searchRef.current?.focus()} /> : null}
          </View>
        </View>
      ) : null}
    </SetupScreen>
  );
}

function splitStory(saved: string[] | null | undefined) {
  const known = new Set(storyCatalog());
  const picked = uniqueLabels(saved ?? []);
  return { picked, extra: picked.filter((item) => !known.has(item)) };
}

export function LovesScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, '/(setup)/story' as Href)} />;
  if (!session.activeChild) return <NeedChild />;
  return <LovesBody child={session.activeChild} />;
}

function LovesBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const layout = useLayout();
  const estimated = useInnerWidth();
  const name = childLabel(child);
  const words = wordsFor(child.pronouns, name);
  const initial = useMemo(() => splitLoves(child.loves), [child.loves]);
  const [picked, setPicked] = useState<string[]>(initial.loves);
  const [great, setGreat] = useState<string[]>(initial.great);
  const [custom, setCustom] = useState<string[]>(initial.custom);
  const [grid, setGrid] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [holding, setHolding] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = ((grid > 0 ? grid : estimated) - 20) / 3;
  const choices = [...strengths.filter((item) => !custom.includes(item)), ...custom];

  function togglePicture(label: string) {
    setPicked((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]));
  }

  function toggleGreat(label: string) {
    setGreat((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]));
  }

  function closeAdd() {
    setAdding(false);
    setRenaming(null);
    setDraft('');
  }

  function addStrength() {
    const label = draft.trim().slice(0, 30);
    if (!label) return;
    const previous = renaming;
    const match = choices.find((item) => item.toLowerCase() === label.toLowerCase() && item !== previous);
    if (previous) {
      if (match) {
        setCustom((current) => current.filter((item) => item !== previous));
        setGreat((current) => {
          const next = current.filter((item) => item !== previous);
          return next.includes(match) ? next : [...next, match];
        });
      } else {
        setCustom((current) => current.map((item) => (item === previous ? label : item)));
        setGreat((current) => current.map((item) => (item === previous ? label : item)));
      }
      closeAdd();
      return;
    }
    if (match) {
      setGreat((current) => (current.includes(match) ? current : [...current, match]));
      closeAdd();
      return;
    }
    setCustom((current) => [...current, label]);
    setGreat((current) => [...current, label]);
    closeAdd();
    toast.show({
      title: `“${label}” added`,
      place: 'top',
      undo: () => {
        setCustom((current) => current.filter((item) => item !== label));
        setGreat((current) => current.filter((item) => item !== label));
      },
    });
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await persistDetails(client, session, child.id, { loves: uniqueLabels([...picked, ...great]) });
      router.push(talkHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  const continueLabel = picked.length ? `Continue with ${picked.length}` : 'Continue';

  return (
    <SetupScreen
      onBack={() => leave(router, '/(setup)/story' as Href)}
      onSkip={() => router.push(talkHref)}
      footer={<Button label={continueLabel} loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 8, fontSize: layout.s(28), lineHeight: layout.s(34), letterSpacing: -1 }}>
        What does {name} love?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        We'll bring {words.possessive} favourite things into games and practice, so it feels like play.
      </Text>
      {error ? <SaveError body={error} /> : null}
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}
        onLayout={(event) => setGrid(event.nativeEvent.layout.width)}>
        {loveTiles.map(([id, label]) => {
          const on = picked.includes(label);
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              onPress={() => togglePicture(label)}
              style={({ pressed }) => ({
                width: card,
                height: 100,
                borderRadius: 20,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? parent.color.ink : parent.color.border,
                backgroundColor: parent.color.surface,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingHorizontal: 4,
                opacity: pressed ? 0.9 : 1,
                ...(on ? shadow('e2') : shadow('e1')),
              })}>
              {on ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: parent.color.ink,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Icon name="tick" size={12} color="#FFFFFF" />
                </View>
              ) : null}
              <Image source={loveArt[id]} style={{ width: 62, height: 62 }} contentFit="contain" />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{
                  textAlign: 'center',
                  fontFamily: fontFamily.geist600,
                  fontSize: 13.5,
                  lineHeight: 17,
                  letterSpacing: -0.15,
                  color: parent.color.ink,
                }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text
        variant="h3"
        style={{ marginTop: 24, marginBottom: 12, marginHorizontal: 2, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 }}>
        {greatHeading(words)}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {choices.map((item) => (
          <PickChip
            key={item}
            label={item}
            height={42}
            fontSize={15}
            selected={great.includes(item)}
            onPress={() => toggleGreat(item)}
            onLongPress={custom.includes(item) ? () => setHolding(item) : undefined}
          />
        ))}
        <AddChip
          label="Add"
          height={42}
          onPress={() => {
            setRenaming(null);
            setDraft('');
            setAdding(true);
          }}
        />
      </View>
      <BottomSheet visible={adding} onClose={closeAdd}>
        <Text variant="h3" style={{ fontSize: 22, lineHeight: 28 }}>
          {greatSheetTitle(words)}
        </Text>
        <View style={{ height: 12 }} />
        <TextField
          value={draft}
          onChangeText={(value) => setDraft(value.slice(0, 30))}
          autoFocus
          maxLength={30}
          returnKeyType="done"
          onSubmit={addStrength}
          hint="A few words is perfect, like “climbing” or “making us laugh”."
        />
        <View style={{ height: 16 }} />
        <Button label="Add" disabled={!draft.trim()} onPress={addStrength} />
      </BottomSheet>
      <BottomSheet visible={holding != null} onClose={() => setHolding(null)}>
        <Text variant="h3">{holding}</Text>
        <View style={{ height: 16 }} />
        <Button
          label="Rename"
          onPress={() => {
            setDraft(holding ?? '');
            setRenaming(holding);
            setHolding(null);
            setAdding(true);
          }}
        />
        <View style={{ height: 10 }} />
        <Button
          label="Remove"
          variant="secondary"
          onPress={() => {
            const label = holding;
            setCustom((current) => current.filter((item) => item !== label));
            setGreat((current) => current.filter((item) => item !== label));
            setHolding(null);
          }}
        />
      </BottomSheet>
    </SetupScreen>
  );
}

function splitLoves(saved: string[] | null | undefined) {
  const pictures = new Set<string>(loveTiles.map((tile) => tile[1]));
  const known = new Set<string>(strengths);
  const loves: string[] = [];
  const great: string[] = [];
  const custom: string[] = [];
  for (const item of saved ?? []) {
    if (pictures.has(item)) loves.push(item);
    else {
      great.push(item);
      if (!known.has(item as (typeof strengths)[number])) custom.push(item);
    }
  }
  return { loves, great, custom };
}

export function TalkScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, lovesHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <TalkBody child={session.activeChild} />;
}

function TalkBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const name = childLabel(child);
  const [picked, setPicked] = useState<string[]>(() => (child.communication ?? []).filter((item): item is string => !!item));
  const [other, setOther] = useState(child.communication_note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(title: string) {
    setPicked((current) => (current.includes(title) ? current.filter((item) => item !== title) : [...current, title]));
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const somethingElse = picked.includes('Something else');
      await persistDetails(client, session, child.id, {
        communication: uniqueLabels(picked),
        communication_note: somethingElse ? other.trim().slice(0, limits.communicationNote.max) || null : null,
      });
      router.push(practiceHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SetupScreen
      keyboard
      onBack={() => leave(router, lovesHref)}
      onSkip={() => router.push(practiceHref)}
      footer={<Button label="Continue" loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 8, fontSize: layout.s(28), lineHeight: layout.s(34), letterSpacing: -1 }}>
        How does {name} tell you things?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        Pick all that fit. We'll show activities in the same way.
      </Text>
      {error ? <SaveError body={error} /> : null}
      <View style={{ gap: 8, marginTop: 20 }}>
        {talkOptions.map(([id, title, line]) => {
          const on = picked.includes(title);
          return (
            <View
              key={id}
              style={{
                borderRadius: 20,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? parent.color.ink : parent.color.border,
                backgroundColor: parent.color.surface,
                paddingHorizontal: 14,
                paddingVertical: on ? 11.5 : 12,
                ...(on ? shadow('e2') : shadow('e1')),
              }}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={title}
                onPress={() => toggle(title)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Image source={talkArt[id]} style={{ width: 50, height: 50 }} contentFit="contain" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 21, letterSpacing: -0.2, color: parent.color.ink }}>
                    {title}
                  </Text>
                  <Text style={{ marginTop: 2, fontSize: 13.5, lineHeight: 18, color: parent.color.ink3 }}>{line}</Text>
                </View>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    borderWidth: 1.5,
                    borderColor: on ? parent.color.ink : parent.color.border2,
                    backgroundColor: on ? parent.color.ink : parent.color.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {on ? <Icon name="tick" size={13} color="#FFFFFF" /> : null}
                </View>
              </Pressable>
              {title === 'Something else' && on ? (
                <View style={{ marginTop: 12 }}>
                  <TextField
                    value={other}
                    onChangeText={(value) => setOther(value.slice(0, limits.communicationNote.max))}
                    placeholder="In your own words"
                    multiline
                    autoFocus
                    maxLength={limits.communicationNote.max}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </SetupScreen>
  );
}

export function PracticeScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, talkHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <PracticeBody child={session.activeChild} />;
}

function PracticeBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const name = childLabel(child);
  const words = wordsFor(child.pronouns, name);
  const categories = useQuery({
    queryKey: keys.categories,
    queryFn: ({ signal }) => listCategories(signal),
  });
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const [picked, setPicked] = useState<number[]>([]);
  const [days, setDays] = useState<string[]>([...ALL_DAYS]);
  const [time, setTime] = useState<TimeId>('AFTER_DINNER');
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readyData = !!library.data && !!categories.data;
  const loading = (categories.isLoading || library.isLoading) && !readyData;
  const failed = (categories.isError || library.isError) && !readyData;
  const groups = useMemo(() => groupLessons(categories.data?.categories ?? [], library.data?.skills ?? []), [categories.data, library.data]);
  const showEmpty = readyData && groups.length === 0 && !failed;
  const showList = readyData && groups.length > 0;

  function toggle(id: number) {
    setPicked((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 50) return current;
      return [...current, id];
    });
  }

  function toggleDay(api: string) {
    setDays((current) => {
      if (current.includes(api)) {
        if (current.length === 1) return current;
        return current.filter((day) => day !== api);
      }
      return [...current, api];
    });
  }

  function retry() {
    void categories.refetch();
    void library.refetch();
  }

  async function add() {
    if (!picked.length || !days.length) return;
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await scheduleLessonsBulk({
        child_id: child.id,
        skill_ids: picked,
        days,
        time_of_day: time as TimeOfDay,
      });
      await client.invalidateQueries({ queryKey: keys.schedule(child.id) });
      router.push(readyHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  const countLabel = picked.length === 1 ? 'Add 1 lesson' : picked.length > 1 ? `Add ${picked.length} lessons` : 'Add lessons';
  let tile = 0;

  return (
    <SetupScreen
      onBack={() => leave(router, talkHref)}
      onSkip={showEmpty ? undefined : () => router.push(readyHref)}
      footer={
        showEmpty ? (
          <Button label="Continue" onPress={() => router.push(readyHref)} />
        ) : showList ? (
          <View style={{ gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change days and time"
              onPress={() => setSheet(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 11,
                paddingHorizontal: 14,
                borderRadius: 16,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
              }}>
              <Image source={clockArt} style={{ width: 30, height: 30 }} contentFit="contain" />
              <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: parent.color.ink2 }}>
                <Text style={{ fontFamily: fontFamily.geist600, fontSize: 14, lineHeight: 19, color: parent.color.ink }}>
                  {scheduleTitle(days, time)}
                </Text>
                {'\n'}You can change days and times later
              </Text>
              <Text style={{ fontFamily: fontFamily.geist600, fontSize: 14, color: parent.color.accent }}>Change</Text>
            </Pressable>
            <Button label={countLabel} disabled={!picked.length || saving} loading={saving} onPress={() => void add()} />
          </View>
        ) : null
      }>
      {!online ? <OfflineBanner onRetry={retry} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 8, fontSize: layout.s(28), lineHeight: layout.s(34), letterSpacing: -1 }}>
        What should {name} practise first?
      </Text>
      {showEmpty ? null : (
        <Text variant="onbSub" style={{ marginTop: 8 }}>
          These are lessons from our library. The ones you pick go on {words.possessive} day.
        </Text>
      )}
      {error ? <SaveError body={error} /> : null}
      {loading ? (
        <View style={{ marginTop: 18 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}
      {failed ? (
        <ErrorState
          body={isOffline(categories.error) || isOffline(library.error) || !online ? messageFor('offline') : undefined}
          onRetry={retry}
        />
      ) : null}
      {showEmpty ? (
        <View style={{ marginTop: 60, alignItems: 'center' }}>
          <Image
            accessible={false}
            source={sproutArt}
            style={{ width: layout.s(120), height: layout.s(120) }}
            contentFit="contain"
          />
          <Text
            style={{
              marginTop: 14,
              textAlign: 'center',
              fontFamily: fontFamily.geist600,
              fontSize: layout.s(21),
              lineHeight: layout.s(26),
              letterSpacing: -0.5,
              color: parent.color.ink,
            }}>
            Lessons are on their way
          </Text>
          <Text
            variant="onbSub"
            style={{ marginTop: 8, textAlign: 'center', maxWidth: 290, letterSpacing: -0.1 }}>
            We're adding the first lessons now. You'll be able to pick them in Learn, and we'll let you know.
          </Text>
        </View>
      ) : null}
      {showList
        ? groups.map((group) => {
            const chosen = group.skills.filter((skill) => picked.includes(skill.id)).length;
            return (
              <View key={group.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 8, paddingHorizontal: 2 }}>
                  <CategoryMark name={group.name} uri={group.thumbnail_url} />
                  <Text style={{ flex: 1, fontFamily: fontFamily.geist600, fontSize: 16.5, lineHeight: 22, letterSpacing: -0.3, color: parent.color.ink }}>
                    {group.name}
                  </Text>
                  {chosen > 0 ? (
                    <View style={{ height: 24, borderRadius: 999, paddingHorizontal: 9, backgroundColor: parent.color.ink, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: fontFamily.geist600, fontSize: 12, lineHeight: 16, color: '#FFFFFF' }}>{chosen} picked</Text>
                    </View>
                  ) : null}
                </View>
                <View
                  style={{
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    borderRadius: 22,
                    overflow: 'hidden',
                    ...shadow('e1'),
                  }}>
                  {group.skills.map((skill, index) => {
                    const on = picked.includes(skill.id);
                    const color = TILES[tile % TILES.length] ?? parent.tile.butter;
                    tile += 1;
                    const games = questionsLine(skill.question_count);
                    return (
                      <Pressable
                        key={skill.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={skill.title}
                        onPress={() => toggle(skill.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          minHeight: 72,
                          paddingVertical: 10,
                          paddingHorizontal: 14,
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderTopColor: parent.color.border,
                        }}>
                        <LessonArt title={skill.title} category={group.name} uri={skill.thumbnail_url} color={color} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
                            {skill.title}
                          </Text>
                          {games ? <Text variant="t2">{games}</Text> : null}
                        </View>
                        <View
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: on ? parent.color.ink : parent.color.surface,
                            borderWidth: on ? 0 : 1.5,
                            borderColor: parent.color.border2,
                          }}>
                          {on ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })
        : null}
      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text variant="titleM" style={{ fontSize: 24, lineHeight: 29, letterSpacing: -0.7 }}>
          When should {words.subject} play them?
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 }}>
          <Text variant="label">Days</Text>
          {days.length >= WEEK.length ? (
            <Text style={{ fontFamily: fontFamily.geist500, fontSize: 13, color: parent.color.ink3 }}>Every day</Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEK.map((day) => {
            const on = days.includes(day.api);
            return (
              <Pressable
                key={day.api}
                accessibilityRole="button"
                accessibilityLabel={day.name}
                accessibilityState={{ selected: on }}
                onPress={() => toggleDay(day.api)}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? parent.color.ink : parent.color.surface,
                  borderWidth: 1,
                  borderColor: on ? parent.color.ink : parent.color.border2,
                }}>
                <Text style={{ fontFamily: fontFamily.geist600, fontSize: 14, color: on ? '#FFFFFF' : parent.color.ink2 }}>{day.letter}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
          Time of day
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TIMES.map((item) => (
            <PickChip
              key={item.id}
              label={item.label}
              height={38}
              tick={false}
              selected={time === item.id}
              onPress={() => setTime(item.id)}
            />
          ))}
        </View>
        <Text variant="small" style={{ textAlign: 'center', marginTop: 16 }}>
          They go after {words.possessive} other lessons. You can change this any time.
        </Text>
        <View style={{ height: 16 }} />
        <Button label="Done" onPress={() => setSheet(false)} />
      </BottomSheet>
    </SetupScreen>
  );
}

function groupLessons(categories: CategoryRead[], skills: SkillRead[]) {
  const byCategory = new Map<number, SkillRead[]>();
  for (const skill of skills) {
    const list = byCategory.get(skill.category_id) ?? [];
    list.push(skill);
    byCategory.set(skill.category_id, list);
  }
  const used = new Set<number>();
  const groups: { id: number; name: string; thumbnail_url?: string | null; skills: SkillRead[] }[] = [];
  for (const category of categories) {
    const rows = byCategory.get(category.id) ?? [];
    if (!rows.length) continue;
    used.add(category.id);
    groups.push({ id: category.id, name: category.name, thumbnail_url: category.thumbnail_url, skills: rows });
  }
  const rest = skills.filter((skill) => !used.has(skill.category_id));
  if (rest.length) groups.push({ id: 0, name: 'Lessons', thumbnail_url: null, skills: rest });
  return groups;
}

function CategoryMark({ name, uri }: { name: string; uri?: string | null }) {
  const [failed, setFailed] = useState(false);
  const local = categoryArt(name);
  if (uri && !failed) {
    return <Image source={{ uri }} style={{ width: 30, height: 30 }} contentFit="contain" onError={() => setFailed(true)} />;
  }
  if (local) return <Image source={local} style={{ width: 30, height: 30 }} contentFit="contain" />;
  return (
    <View
      style={{
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: parent.tile.butter,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontFamily: fontFamily.geist600, fontSize: 13, color: parent.color.ink2 }}>{name.slice(0, 1)}</Text>
    </View>
  );
}

function LessonArt({ title, category, uri, color }: { title: string; category: string; uri?: string | null; color: string }) {
  return (
    <View style={{ width: 52, height: 52, borderRadius: 15, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <LessonMark
        title={title}
        categoryName={category}
        uri={uri}
        size={44}
        letter={
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 18, color: parent.color.ink2 }}>{title.slice(0, 1).toUpperCase()}</Text>
        }
      />
    </View>
  );
}

export function ReadyScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, practiceHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <ReadyBody childId={session.activeChild.id} />;
}

function ReadyBody({ childId }: { childId: number }) {
  const router = useRouter();
  const online = useOnline();
  const layout = useLayout();
  const childQuery = useQuery({
    queryKey: keys.child(childId),
    queryFn: ({ signal }) => getChild(childId, signal),
  });
  const scheduleQuery = useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
  });
  const child = childQuery.data;
  const scheduleWaiting = !scheduleQuery.data && scheduleQuery.isFetching && !scheduleQuery.isError;
  if (!child && (childQuery.isLoading || childQuery.isFetching)) {
    return (
      <Screen column="onboarding">
        <SkeletonRows rows={3} />
      </Screen>
    );
  }
  if (!child) {
    return (
      <SetupScreen onBack={() => leave(router, practiceHref)}>
        {!online ? <OfflineBanner onRetry={() => void childQuery.refetch()} /> : null}
        <ErrorState
          title="This didn't load"
          body={childQuery.error instanceof ApiError ? childQuery.error.message : messageFor('internal_error')}
          onRetry={() => void childQuery.refetch()}
        />
      </SetupScreen>
    );
  }
  if (scheduleWaiting) {
    return (
      <Screen column="onboarding">
        <SkeletonRows rows={3} />
      </Screen>
    );
  }

  const name = childLabel(child);
  const words = wordsFor(child.pronouns, name);
  const titles = (scheduleQuery.data?.schedule ?? [])
    .map((item) => item.skill_title?.trim() ?? '')
    .filter((title) => title.length > 0);
  const loves = (child.loves ?? []).filter((item): item is string => !!item);
  const talks = talkSummary(
    (child.communication ?? []).filter((item): item is string => !!item),
    child.communication_note,
  );
  const rows: [string, string][] = [];
  if (titles.length) rows.push(['Practising', listLine(titles)]);
  if (loves.length) rows.push(['Loves', listLine(loves)]);
  if (talks.length) rows.push(['Talks with', listLine(talks)]);
  const first = titles[0];
  const spaceTitle = name === 'your child' ? "Your child's space" : `${name}'s space`;

  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ gap: 10 }}>
          <Button label="Go to Today" onPress={() => router.replace(todayHref)} />
          <Button label="Invite family" variant="secondary" icon="add-person" onPress={() => router.push(familyHref)} />
        </View>
      }>
      {!online ? <OfflineBanner onRetry={() => void scheduleQuery.refetch()} /> : null}
      <View style={{ alignItems: 'center' }}>
        <ReadyMark name={child.name} uri={child.avatar_url} />
        <Text
          accessibilityRole="header"
          style={{
            textAlign: 'center',
            marginTop: 22,
            fontFamily: fontFamily.geist600,
            fontSize: layout.s(32),
            lineHeight: layout.s(38),
            letterSpacing: -1,
            color: parent.color.ink,
          }}>
          {spaceTitle}
          {'\n'}is{' '}
          <Text
            style={{
              fontFamily: fontFamily.serifItalic,
              fontSize: layout.s(40),
              lineHeight: layout.s(44),
              letterSpacing: -0.4,
              color: parent.color.ink,
            }}>
            ready
          </Text>
        </Text>
        {first ? (
          <Text variant="onbSub" style={{ textAlign: 'center', maxWidth: 310, marginTop: 8 }}>
            {words.cap} first practice,{' '}
            <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 23, color: parent.color.ink }}>{first}</Text>
            , is waiting for you in Today.
          </Text>
        ) : null}
        {scheduleQuery.isError ? (
          <View style={{ width: '100%', marginTop: 16 }}>
            <ErrorState
              title="Lessons didn't load"
              body={isOffline(scheduleQuery.error) || !online ? messageFor('offline') : undefined}
              onRetry={() => void scheduleQuery.refetch()}
            />
          </View>
        ) : null}
        {rows.length ? (
          <View
            style={{
              width: '100%',
              marginTop: 26,
              paddingVertical: 2,
              paddingHorizontal: 16,
              backgroundColor: parent.color.surface,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: parent.color.border,
              ...shadow('e1'),
            }}>
            {rows.map(([label, value], index) => (
              <View
                key={label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  paddingVertical: 12,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: parent.color.border,
                }}>
                <Text style={{ width: 104, fontFamily: fontFamily.geist400, fontSize: 14, lineHeight: 20, color: parent.color.ink3 }}>
                  {label}
                </Text>
                <Text style={{ flex: 1, fontFamily: fontFamily.geist500, fontSize: 14, lineHeight: 20, color: parent.color.ink }}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function ReadyMark({ name, uri }: { name: string; uri?: string | null }) {
  const size = 180;
  const radius = 84;
  const center = 90;
  const length = 2 * Math.PI * radius;
  return (
    <View style={{ width: size, height: size, marginTop: 28 }}>
      <Svg width={280} height={280} style={{ position: 'absolute', left: -50, top: -50 }} pointerEvents="none">
        <Defs>
          <RadialGradient id="readyGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#F5C66B" stopOpacity={0.45} />
            <Stop offset="0.68" stopColor="#F5C66B" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={140} cy={140} r={140} fill="url(#readyGlow)" />
      </Svg>
      <View style={{ position: 'absolute', left: 20, top: 20 }}>
        <Avatar name={name} uri={uri} size={140} />
      </View>
      <Svg width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id="readyRing" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8FE3C3" />
            <Stop offset="0.35" stopColor="#8CC8F0" />
            <Stop offset="0.7" stopColor="#EE8FB0" />
            <Stop offset="1" stopColor="#F5C66B" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="url(#readyRing)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${length * 0.86} ${length}`}
          transform={`rotate(118 ${center} ${center})`}
        />
        <Circle cx={166} cy={125} r={5.5} fill="#FFF3D1" stroke="#F5C66B" strokeWidth={2} />
      </Svg>
    </View>
  );
}
