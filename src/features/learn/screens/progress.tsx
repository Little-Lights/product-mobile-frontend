import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { getProgress, listCategories, listLibrary } from '@/api/endpoints/learning';
import type { NoteRead, ProgressLesson } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, MissingState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { linesFor } from '@/utils/child-lines';
import { categoryTileColor, learnArt } from '@/features/learn/lib/catalog';
import { LessonMark } from '@/features/learn/lib/lesson-art';
import { LearnEnter, LearnPress } from '@/features/learn/components/motion';
import { keys } from '@/queries/keys';
import { useNotes } from '@/queries/use-notes';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

type Range = 'week' | 'month';

const DAY_LETTERS = ['W', 'T', 'F', 'S', 'S', 'M', 'T'] as const;

export function ProgressHome() {
  const router = useRouter();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');
  const [range, setRange] = useState<Range>('week');

  const progress = useQuery({
    queryKey: keys.progress(childId),
    queryFn: ({ signal }) => getProgress(childId, signal),
    enabled: childId > 0,
  });
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });

  const refetch = progress.refetch;
  useFocusEffect(
    useCallback(() => {
      if (childId > 0) void refetch();
    }, [childId, refetch]),
  );

  const lessons = progress.data?.lessons ?? [];
  const skillById = useMemo(
    () => new Map((library.data?.skills ?? []).map((row) => [row.id, row])),
    [library.data?.skills],
  );
  const ready = !!progress.data;
  const loading = progress.isLoading && !ready;
  const failed = progress.isError && !ready;

  const title = name ? `How ${name} is getting on` : `How ${words.subject} is getting on`;
  const lightCaption =
    words.subject === 'he' || words.subject === 'she' || words.subject === 'they'
      ? `A light for each day ${words.subject} played or practised`
      : `A light for each day ${name || 'your child'} played or practised`;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  }

  if (failed) {
    return (
      <Screen>
        <Chrome title={title} onBack={back} />
        <ErrorState title="Progress didn't load" body="Check your internet and try again." onRetry={() => void progress.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Chrome title={title} onBack={back} />
      {!online ? <OfflineBanner onRetry={() => void progress.refetch()} /> : null}

      <RangeToggle range={range} onChange={setRange} />

      {loading ? (
        <View style={{ marginTop: 14 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}

      {!loading ? (
        <>
          <LearnEnter>
          <View
            style={{
              marginTop: 14,
              borderRadius: 24,
              backgroundColor: '#FFF8EA',
              borderWidth: 1,
              borderColor: '#F0E1C6',
              paddingTop: 14,
              paddingBottom: 10,
              paddingHorizontal: 10,
              alignItems: 'center',
            }}>
            <EmptyLights />
            <Text style={{ marginTop: 4, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, textAlign: 'center' }}>
              {lightCaption}
            </Text>
          </View>
          </LearnEnter>

          <LearnEnter delay={60}>
          <Text
            style={{
              marginTop: 18,
              marginHorizontal: 4,
              marginBottom: 2,
              ...geist('600'),
              fontSize: 13,
              letterSpacing: 0.78,
              textTransform: 'uppercase',
              color: parent.color.ink3,
            }}>
            This week
          </Text>
          </LearnEnter>

          {!lessons.length ? (
            <LearnEnter delay={90}>
            <View
              style={{
                marginTop: 8,
                padding: 16,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                ...shadow('e1'),
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20 }}>No lessons yet</Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                {name
                  ? `Add a few for ${name}. You'll see what ${words.subject} played here.`
                  : "Add a few lessons. You'll see what was played here."}
              </Text>
            </View>
            </LearnEnter>
          ) : (
            <View
              style={{
                marginTop: 8,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                paddingHorizontal: 14,
                ...shadow('e1'),
              }}>
              {lessons.map((lesson, index) => {
                const skill = skillById.get(lesson.skill_id);
                const titleText = lesson.title || skill?.title || 'Lesson';
                const color = categoryTileColor(titleText, index);
                return (
                  <LearnEnter key={`${lesson.skill_id}-${lesson.schedule_id ?? index}`} delay={90 + Math.min(index, 6) * 40}>
                  <LearnPress
                    accessibilityRole="button"
                    accessibilityLabel={titleText}
                    onPress={() =>
                      router.push({
                        pathname: '/learn/progress/lesson/[id]',
                        params: { id: String(lesson.skill_id) },
                      } as Href)
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 12,
                      paddingVertical: 10,
                      borderTopWidth: index ? 1 : 0,
                      borderTopColor: parent.color.border,
                    }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 13,
                        backgroundColor: color,
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}>
                      {skill?.thumbnail_url ? (
                        <Image source={{ uri: skill.thumbnail_url }} style={{ width: 38, height: 38 }} contentFit="contain" />
                      ) : (
                        <Image source={learnArt.playDisc} style={{ width: 38, height: 38 }} contentFit="contain" />
                      )}
                    </View>
                    <View style={{ flex: 1, paddingTop: 2 }}>
                      <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 22, letterSpacing: -0.15, color: parent.color.ink }}>
                        {lessonLine(words.subject, titleText, lesson)}
                      </Text>
                    </View>
                  </LearnPress>
                  </LearnEnter>
                );
              })}
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="What helped"
            onPress={() => router.push('/learn/progress/what-helped' as Href)}
            style={{ marginTop: 16, marginBottom: 8, alignSelf: 'flex-start' }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink, textDecorationLine: 'underline' }}>What helped</Text>
          </Pressable>
        </>
      ) : null}
    </Screen>
  );
}

export function LessonProgress() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ id?: string }>();
  const skillId = Number(params.id);
  const missing = !Number.isInteger(skillId) || skillId < 1;
  const { activeChild, me } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');

  const progress = useQuery({
    queryKey: keys.progress(childId),
    queryFn: ({ signal }) => getProgress(childId, signal),
    enabled: childId > 0,
  });
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const categories = useQuery({
    queryKey: keys.categories,
    queryFn: ({ signal }) => listCategories(signal),
  });
  const notes = useNotes(childId, Number.isInteger(skillId) && skillId > 0 ? skillId : undefined);

  const [moreOpen, setMoreOpen] = useState(false);
  const lesson = (progress.data?.lessons ?? []).find((row) => row.skill_id === skillId);
  const skill = (library.data?.skills ?? []).find((row) => row.id === skillId);
  const title = skill?.title || lesson?.title || 'Lesson';
  const categoryName = categories.data?.categories.find((row) => row.id === skill?.category_id)?.name ?? '';
  const color = categoryTileColor(title, skillId);
  const noteRows = notes.data?.notes ?? [];
  const authors = uniqueAuthors(noteRows, me?.user.id);
  const latest = noteRows[0];

  const loading = (progress.isLoading || library.isLoading) && !progress.data && !library.data;
  const failed = (progress.isError || library.isError) && !lesson && !skill;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/learn/progress' as Href);
  }

  if (missing) {
    return (
      <Screen>
        <Chrome title="Lesson" onBack={back} />
        <MissingState title="This lesson is missing" body="Open the lesson from Learn progress." />
      </Screen>
    );
  }

  if (failed) {
    return (
      <Screen>
        <Chrome title="Lesson" onBack={back} />
        <ErrorState title="Couldn't load this lesson" body="Check your internet and try again." onRetry={() => void progress.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Chrome title={title} onBack={back} right={<IconButton name="more-dots" label="More" onPress={() => setMoreOpen(true)} />} />
      {!online ? <OfflineBanner onRetry={() => void progress.refetch()} /> : null}
      {loading ? <SkeletonRows rows={4} /> : null}
      {!loading ? (
        <>
          <LearnEnter>
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 4, alignItems: 'center' }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 19,
                backgroundColor: color,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}>
              <LessonMark
                title={title}
                categoryName={categoryName}
                uri={skill?.thumbnail_url}
                size={55}
                letter={<Text style={{ ...geist('600'), fontSize: 22, color: parent.color.ink2 }}>{title.slice(0, 1)}</Text>}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 22, lineHeight: 28, letterSpacing: -0.6, color: parent.color.ink }}>
                {headlineFor(lesson, words)}
              </Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
                {sublineFor(lesson)}
              </Text>
            </View>
          </View>

          <Text
            style={{
              marginTop: 20,
              marginHorizontal: 4,
              marginBottom: 10,
              ...geist('600'),
              fontSize: 13,
              letterSpacing: 0.78,
              textTransform: 'uppercase',
              color: parent.color.ink3,
            }}>
            How it went
          </Text>
          <View
            style={{
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              padding: 16,
              ...shadow('e1'),
            }}>
            <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink }}>
              {howItWent(words.subject, lesson)}
            </Text>
          </View>

          <Text
            style={{
              marginTop: 20,
              marginHorizontal: 4,
              marginBottom: 10,
              ...geist('600'),
              fontSize: 13,
              letterSpacing: 0.78,
              textTransform: 'uppercase',
              color: parent.color.ink3,
            }}>
            Notes
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notes"
            onPress={() =>
              router.push({ pathname: '/learn/progress/notes', params: { skillId: String(skillId) } } as Href)
            }
            style={{
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              ...shadow('e1'),
            }}>
            <StackedAuthors notes={noteRows} selfId={me?.user.id} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20 }} numberOfLines={1}>
                {authors.length ? `Notes from ${authors.join(', ')}` : 'Notes'}
              </Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }} numberOfLines={1}>
                {latest?.body ? `Latest: "${latest.body}"` : 'No notes yet'}
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
          </LearnEnter>
        </>
      ) : null}
      <BottomSheet visible={moreOpen} onClose={() => setMoreOpen(false)}>
        <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>More</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notes"
          onPress={() => {
            setMoreOpen(false);
            router.push({ pathname: '/learn/progress/notes', params: { skillId: String(skillId) } } as Href);
          }}
          style={{ minHeight: 52, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: parent.color.border }}>
          <Text style={{ ...geist('500'), fontSize: 16, color: parent.color.ink }}>Notes</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="What helped"
          onPress={() => {
            setMoreOpen(false);
            router.push('/learn/progress/what-helped' as Href);
          }}
          style={{ minHeight: 52, justifyContent: 'center' }}>
          <Text style={{ ...geist('500'), fontSize: 16, color: parent.color.ink }}>What helped</Text>
        </Pressable>
      </BottomSheet>
    </Screen>
  );
}

export function LessonNotes() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ skillId?: string }>();
  const skillId = Number(params.skillId);
  const { activeChild, me } = useSession();
  const childId = activeChild?.id ?? 0;
  const [all, setAll] = useState(false);

  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const skill = (library.data?.skills ?? []).find((row) => row.id === skillId);
  const filtered = useNotes(childId, !all && Number.isInteger(skillId) && skillId > 0 ? skillId : undefined);
  const notes = filtered.data?.notes ?? [];
  const loading = filtered.isLoading && !filtered.data;
  const failed = filtered.isError && !filtered.data;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/learn/progress' as Href);
  }

  if (failed) {
    return (
      <Screen>
        <Chrome title="Notes" onBack={back} />
        <ErrorState title="Notes didn't load" body="Check your internet and try again." onRetry={() => void filtered.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Chrome title="Notes" onBack={back} />
      {!online ? <OfflineBanner onRetry={() => void filtered.refetch()} /> : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
        {skill ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !all }}
            onPress={() => setAll(false)}
            style={{
              height: 36,
              borderRadius: 999,
              paddingLeft: 4,
              paddingRight: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: !all ? parent.color.ink : parent.color.surface,
              borderWidth: 1,
              borderColor: !all ? parent.color.ink : parent.color.border2,
            }}>
            {skill.thumbnail_url ? (
              <Image source={{ uri: skill.thumbnail_url }} style={{ width: 24, height: 24 }} contentFit="contain" />
            ) : null}
            <Text style={{ ...geist('500'), fontSize: 13.5, color: !all ? '#FFFFFF' : parent.color.ink }} numberOfLines={1}>
              {skill.title}
            </Text>
            {!all ? <Icon name="close-x-thin" size={12} color="#FFFFFF" /> : null}
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: all }}
          onPress={() => setAll(true)}
          style={{
            height: 36,
            borderRadius: 999,
            paddingHorizontal: 13,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: all ? parent.color.ink : parent.color.surface,
            borderWidth: 1,
            borderColor: all ? parent.color.ink : parent.color.border2,
          }}>
          <Text style={{ ...geist('500'), fontSize: 13.5, color: all ? '#FFFFFF' : parent.color.ink }}>All notes</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ marginTop: 12 }}>
          <SkeletonRows rows={3} />
        </View>
      ) : null}

      {!loading && !notes.length ? (
        <View style={{ marginTop: 24 }}>
          <Text style={{ ...geist('600'), fontSize: 16, textAlign: 'center' }}>No notes yet</Text>
          <Text style={{ marginTop: 6, ...geist('400'), fontSize: 14, lineHeight: 20, color: parent.color.ink3, textAlign: 'center' }}>
            Notes from everyone in the family show here.
          </Text>
        </View>
      ) : null}

      {!loading
        ? notes.map((note, index) => (
            <LearnEnter key={note.id} delay={Math.min(index, 6) * 35}>
              <NoteCard note={note} selfId={me?.user.id} />
            </LearnEnter>
          ))
        : null}

      <View style={{ marginTop: 14, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <Icon name="info" size={15} color={parent.color.ink3} />
        <Text style={{ flex: 1, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
          Notes from everyone in the family show here.
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a note"
        onPress={() => router.push('/add/note' as Href)}
        style={{
          marginTop: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 20,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: '#CFC6B6',
        }}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="plus-2" size={18} color={parent.color.ink} />
        </View>
        <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>Add a note</Text>
      </Pressable>
    </Screen>
  );
}

export function WhatHelped() {
  const router = useRouter();
  const online = useOnline();
  const { activeChild, me } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');

  const progress = useQuery({
    queryKey: keys.progress(childId),
    queryFn: ({ signal }) => getProgress(childId, signal),
    enabled: childId > 0,
  });
  const notes = useNotes(childId);

  const hintLessons = (progress.data?.lessons ?? []).filter((row) => (row.hints_used ?? 0) > 0);
  const familyNotes = (notes.data?.notes ?? []).filter((row) => row.kind === 'note');
  const wins = (notes.data?.notes ?? []).filter((row) => row.kind === 'win');
  const loading = (progress.isLoading || notes.isLoading) && !progress.data && !notes.data;
  const failed = progress.isError && notes.isError && !progress.data && !notes.data;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/learn/progress' as Href);
  }

  if (failed) {
    return (
      <Screen>
        <Chrome title={name ? `How ${name} is getting on` : `How ${words.subject} is getting on`} onBack={back} />
        <ErrorState title="Couldn't load" body="Check your internet and try again." onRetry={() => void progress.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Chrome title={name ? `How ${name} is getting on` : `How ${words.subject} is getting on`} onBack={back} />
      {!online ? <OfflineBanner onRetry={() => void progress.refetch()} /> : null}
      {loading ? <SkeletonRows rows={4} /> : null}

      {!loading ? (
        <>
          <SectionLabel>What helped</SectionLabel>
          <CardList>
            {hintLessons.length ? (
              hintLessons.map((lesson, index) => (
                <HelpedRow
                  key={`hint-${lesson.skill_id}`}
                  index={index}
                  art={learnArt.note}
                  title={
                    (lesson.hints_used ?? 0) === 1
                      ? `Used a hint in ${lesson.title || 'a lesson'}`
                      : `Used ${lesson.hints_used} hints in ${lesson.title || 'a lesson'}`
                  }
                  sub={lesson.title || undefined}
                />
              ))
            ) : (
              <EmptyInside text={`Hints ${words.subject} used in games will show here.`} />
            )}
          </CardList>

          <SectionLabel>From the family</SectionLabel>
          {familyNotes.length ? (
            familyNotes.slice(0, 6).map((note) => <NoteCard key={note.id} note={note} selfId={me?.user.id} />)
          ) : (
            <CardList>
              <EmptyInside text="Family notes will show here." />
            </CardList>
          )}

          <SectionLabel>Little wins</SectionLabel>
          <CardList>
            {wins.length ? (
              wins.slice(0, 6).map((note, index) => (
                <HelpedRow
                  key={note.id}
                  index={index}
                  title={note.body}
                  sub={[authorLabel(note, me?.user.id), shortWhen(note)].filter(Boolean).join(' · ')}
                  avatar={note.author?.avatar_url}
                  name={authorLabel(note, me?.user.id)}
                />
              ))
            ) : (
              <EmptyInside text="Little wins will show here." />
            )}
          </CardList>
        </>
      ) : null}
    </Screen>
  );
}

function RangeToggle({ range, onChange }: { range: Range; onChange: (next: Range) => void }) {
  const reduced = useReducedMotion();
  const [track, setTrack] = useState(0);
  const slide = useSharedValue(range === 'week' ? 0 : 1);
  useEffect(() => {
    const next = range === 'week' ? 0 : 1;
    slide.value = reduced ? next : withTiming(next, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [range, reduced, slide]);
  const pill = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value * Math.max(0, (track - 8) / 2) }],
  }));
  const width = track > 0 ? (track - 8) / 2 : undefined;
  return (
    <View
      onLayout={(event) => setTrack(event.nativeEvent.layout.width)}
      style={{
        marginTop: 2,
        flexDirection: 'row',
        backgroundColor: parent.color.segTrack,
        borderRadius: 999,
        padding: 4,
        gap: 4,
      }}>
      {track > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 4,
              top: 4,
              width,
              height: 38,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              ...shadow('e1'),
            },
            pill,
          ]}
        />
      ) : null}
      {(
        [
          ['week', 'Last 7 days'],
          ['month', 'This month'],
        ] as const
      ).map(([key, label]) => {
        const on = range === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 14, color: on ? parent.color.ink : parent.color.ink2 }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chrome({
  title,
  onBack,
  onShare,
  right,
}: {
  title: string;
  onBack: () => void;
  onShare?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconButton name="back-chevron-left" label="Back" onPress={onBack} />
      <Text style={{ flex: 1, textAlign: 'center', ...geist('600'), fontSize: 16, color: parent.color.ink }} numberOfLines={1}>
        {title}
      </Text>
      {right ??
        (onShare ? <IconButton name="share" label="Share" onPress={onShare} /> : <View style={{ width: 44 }} />)}
    </View>
  );
}

function LightDot({ index }: { index: number }) {
  const reduced = useReducedMotion();
  const glow = useSharedValue(reduced ? 1 : 0.2);
  useEffect(() => {
    glow.value = reduced ? 1 : withDelay(index * 55, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }));
  }, [glow, index, reduced]);
  const anim = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.7 + glow.value * 0.3 }] }));
  return (
    <Animated.View
      style={[
        {
          width: 10,
          height: 10,
          borderRadius: 5,
          borderWidth: 1.5,
          borderColor: '#C4B8A4',
          backgroundColor: 'transparent',
          marginBottom: 10,
        },
        anim,
      ]}
    />
  );
}

function EmptyLights() {
  return (
    <View style={{ width: '100%', height: 100, justifyContent: 'flex-end', paddingBottom: 4 }}>
      <View
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          top: 18,
          height: 1.6,
          backgroundColor: '#9C8F7C',
          opacity: 0.55,
          borderRadius: 1,
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        {DAY_LETTERS.map((letter, index) => (
          <View key={`${letter}-${index}`} style={{ width: 36, alignItems: 'center' }}>
            <LightDot index={index} />
            <Text
              style={{
                ...geist(index === DAY_LETTERS.length - 1 ? '600' : '500'),
                fontSize: 12,
                color: index === DAY_LETTERS.length - 1 ? parent.color.ink : '#8A8276',
              }}>
              {letter}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      style={{
        marginTop: 18,
        marginHorizontal: 4,
        marginBottom: 8,
        ...geist('600'),
        fontSize: 13,
        letterSpacing: 0.78,
        textTransform: 'uppercase',
        color: parent.color.ink3,
      }}>
      {children}
    </Text>
  );
}

function CardList({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        borderRadius: 22,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        paddingHorizontal: 14,
        ...shadow('e1'),
      }}>
      {children}
    </View>
  );
}

function EmptyInside({ text }: { text: string }) {
  return (
    <View style={{ paddingVertical: 14 }}>
      <Text style={{ ...geist('400'), fontSize: 14, lineHeight: 20, color: parent.color.ink3 }}>{text}</Text>
    </View>
  );
}

function HelpedRow({
  index,
  art,
  title,
  sub,
  avatar,
  name,
}: {
  index: number;
  art?: number;
  title: string;
  sub?: string;
  avatar?: string | null;
  name?: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
        paddingVertical: 11,
        borderTopWidth: index ? 1 : 0,
        borderTopColor: parent.color.border,
      }}>
      {art ? (
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 13,
            backgroundColor: parent.tile.butter,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Image source={art} style={{ width: 38, height: 38 }} contentFit="contain" />
        </View>
      ) : (
        <Avatar uri={mediaUrl(avatar)} name={name} size={44} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink }}>{title}</Text>
        {sub ? (
          <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{sub}</Text>
        ) : null}
      </View>
    </View>
  );
}

function NoteCard({ note, selfId }: { note: NoteRead; selfId?: number }) {
  return (
    <View
      style={{
        marginTop: 8,
        borderRadius: 22,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        paddingVertical: 13,
        paddingHorizontal: 14,
        ...shadow('e1'),
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar uri={mediaUrl(note.author?.avatar_url)} name={authorLabel(note, selfId)} size={30} />
        <Text style={{ flex: 1, ...geist('600'), fontSize: 14 }}>{authorLabel(note, selfId)}</Text>
        <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink3 }}>{shortWhen(note)}</Text>
      </View>
      <Text style={{ marginTop: 8, ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{note.body}</Text>
      {note.skill_title ? (
        <View style={{ marginTop: 9, flexDirection: 'row' }}>
          <View
            style={{
              height: 26,
              borderRadius: 999,
              paddingLeft: 4,
              paddingRight: 10,
              backgroundColor: parent.color.surface2,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
            }}>
            <Text style={{ ...geist('600'), fontSize: 12.5, color: parent.color.ink2 }}>{note.skill_title}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function StackedAuthors({ notes, selfId }: { notes: NoteRead[]; selfId?: number }) {
  const people = notes.slice(0, 3);
  if (!people.length) {
    return (
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: parent.color.surface2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="plus-2" size={14} color={parent.color.ink3} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', width: 30 + Math.max(0, people.length - 1) * 21 }}>
      {people.map((note, index) => (
        <View key={note.id} style={{ marginLeft: index ? -9 : 0, borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 16 }}>
          <Avatar uri={mediaUrl(note.author?.avatar_url)} name={authorLabel(note, selfId)} size={30} />
        </View>
      ))}
    </View>
  );
}

function lessonLine(subject: string, title: string, lesson: ProgressLesson) {
  if (lesson.done) {
    if (subject === 'he' || subject === 'she' || subject === 'they') return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} finished ${title}.`;
    return `Finished ${title}.`;
  }
  const plays = lesson.plays ?? 0;
  if (plays > 0) {
    if (subject === 'he' || subject === 'she' || subject === 'they') {
      return plays === 1 ? `${subject.charAt(0).toUpperCase()}${subject.slice(1)} played ${title} once.` : `${subject.charAt(0).toUpperCase()}${subject.slice(1)} played ${title} ${plays} times.`;
    }
    return plays === 1 ? `Played ${title} once.` : `Played ${title} ${plays} times.`;
  }
  return `${title} is on the list.`;
}

function headlineFor(lesson: ProgressLesson | undefined, words: { subject: string }) {
  if (!lesson) return 'Not played yet';
  if (lesson.done) return 'Finished';
  if ((lesson.plays ?? 0) > 0) return words.subject === 'they' ? 'Started' : 'Started';
  return 'Not played yet';
}

function sublineFor(lesson: ProgressLesson | undefined) {
  if (!lesson) return 'No plays yet';
  const plays = lesson.plays ?? 0;
  const hints = lesson.hints_used ?? 0;
  const parts: string[] = [];
  if (plays === 0) parts.push('No plays yet');
  else parts.push(plays === 1 ? 'Played once' : `Played ${plays} times`);
  if (hints > 0) parts.push(hints === 1 ? '1 hint used' : `${hints} hints used`);
  return parts.join(' · ');
}

function howItWent(subject: string, lesson: ProgressLesson | undefined) {
  if (!lesson || (lesson.plays ?? 0) === 0) {
    return subject === 'he' || subject === 'she' || subject === 'they'
      ? `${subject.charAt(0).toUpperCase()}${subject.slice(1)} hasn't played this lesson yet.`
      : "This lesson hasn't been played yet.";
  }
  const plays = lesson.plays ?? 0;
  const hints = lesson.hints_used ?? 0;
  const correct = lesson.correct_answers ?? 0;
  const asked = lesson.questions_answered ?? 0;
  const bits: string[] = [];
  bits.push(plays === 1 ? 'Played once' : `Played ${plays} times`);
  if (asked > 0) bits.push(`answered ${correct} of ${asked}`);
  if (hints > 0) bits.push(hints === 1 ? 'used 1 hint' : `used ${hints} hints`);
  if (lesson.done) bits.push('and finished');
  return `${bits.join(', ')}.`;
}

function authorLabel(note: NoteRead, selfId?: number) {
  if (selfId != null && note.author?.user_id === selfId) return 'You';
  return firstWord(note.author?.name) || note.author?.name?.trim() || 'Family';
}

function uniqueAuthors(notes: NoteRead[], selfId?: number) {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const note of notes) {
    const label = authorLabel(note, selfId);
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  if (labels.includes('You')) {
    return ['you', ...labels.filter((item) => item !== 'You')];
  }
  return labels;
}

function shortWhen(note: NoteRead) {
  const raw = note.happened_on || note.created_at;
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { weekday: 'short' });
}
