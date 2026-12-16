import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { getChildPin } from '@/api/endpoints/auth';
import { listCategories, listLibrary } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import { OfflineBanner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { linesFor } from '@/features/child-lines';
import {
  byPosition,
  categoryArt,
  categoryTileColor,
  learnArt,
  lessonsLine,
  weekBody,
  weekTitle,
} from '@/features/learn/catalog';
import { LessonMark } from '@/features/learn/lesson-art';
import { useSchedule } from '@/queries/use-kid';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

export function LearnHome() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const layout = useLayout();
  const { activeChild, children } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');
  const [handing, setHanding] = useState(false);

  const categories = useQuery({
    queryKey: keys.categories,
    queryFn: ({ signal }) => listCategories(signal),
  });
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const schedule = useSchedule(childId);

  const refetchCategories = categories.refetch;
  const refetchLibrary = library.refetch;
  const refetchSchedule = schedule.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetchCategories();
      void refetchLibrary();
      if (childId > 0) void refetchSchedule();
    }, [refetchCategories, refetchLibrary, refetchSchedule, childId]),
  );

  const cats = categories.data?.categories ?? [];
  const skills = useMemo(() => library.data?.skills ?? [], [library.data?.skills]);
  const skillById = useMemo(() => new Map(skills.map((row) => [row.id, row])), [skills]);
  const upcoming = byPosition(schedule.data?.schedule ?? []);
  const totalLessons = cats.reduce((sum, row) => sum + (row.skill_count ?? 0), 0) || skills.length;

  const ready = !!categories.data && !!library.data;
  const loading = (categories.isLoading || library.isLoading) && !ready;
  const failed = (categories.isError || library.isError) && !ready;

  const first = upcoming[0];
  const firstTitle = first?.skill_title || skillById.get(first?.skill_id ?? 0)?.title || '';
  const nextTitles = upcoming
    .slice(1, 3)
    .map((row) => row.skill_title || skillById.get(row.skill_id)?.title || '')
    .filter(Boolean);

  function retry() {
    void categories.refetch();
    void library.refetch();
    if (childId > 0) void schedule.refetch();
  }

  function openBrowse(categoryId?: number) {
    router.push({
      pathname: '/learn/browse',
      params: categoryId ? { categoryId: String(categoryId) } : {},
    } as Href);
  }

  function handOver() {
    if (!activeChild || handing) return;
    if (children.length > 1) {
      router.push('/handover/who' as Href);
      return;
    }
    setHanding(true);
    void getChildPin(activeChild.id)
      .then((status) => {
        const params = { childId: String(activeChild.id) };
        if (status.pin_set) router.push({ pathname: '/handover/give', params });
        else router.push({ pathname: '/handover/pin', params: { ...params, intent: 'set' } });
      })
      .catch((caught: unknown) => {
        toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
      })
      .finally(() => setHanding(false));
  }

  if (failed) {
    return (
      <Screen tabs>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ ...geist('600'), fontSize: 16, letterSpacing: -0.2, color: parent.color.ink }}>Learn</Text>
        </View>
        <ErrorState
          title="Lessons didn't load"
          body={
            name
              ? `Check your internet. ${name}'s lessons that are already on this phone still play.`
              : 'Check your internet. Lessons that are already on this phone still play.'
          }
          onRetry={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen tabs>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" variant="display">
          Learn
        </Text>
        <IconButton name="settings-sliders" label="Filters" onPress={() => openBrowse()} />
      </View>

      {!online ? <OfflineBanner onRetry={retry} /> : null}

      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Search lessons"
        onPress={() => openBrowse()}
        style={{
          marginTop: 4,
          height: 48,
          borderRadius: 999,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingHorizontal: 16,
          ...shadow('e1'),
        }}>
        <Icon name="search" size={19} color={parent.color.ink3} />
        <Text style={{ ...geist('400'), fontSize: 15.5, color: parent.color.ink3 }}>Search lessons</Text>
      </Pressable>

      {loading ? (
        <View style={{ marginTop: 14 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}

      {!loading ? (
        <>
          <View
            style={{
              marginTop: 14,
              height: 170,
              borderRadius: 26,
              overflow: 'hidden',
              backgroundColor: '#F4DFC2',
              ...shadow('e2'),
            }}>
            <Image source={learnArt.hero} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" contentPosition="right" />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                backgroundColor: 'transparent',
              }}>
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '66%',
                  backgroundColor: 'rgba(250,236,214,0.92)',
                }}
              />
            </View>
            <View style={{ position: 'absolute', left: 18, top: 16, width: 190 }}>
              <Text
                style={{
                  ...geist('600'),
                  fontSize: 11.5,
                  lineHeight: 16,
                  letterSpacing: 0.92,
                  textTransform: 'uppercase',
                  color: '#36643F',
                }}>
                {name ? `${name}'s space` : 'Child space'}
              </Text>
              <Text
                style={{
                  marginTop: 6,
                  ...geist('600'),
                  fontSize: 23,
                  lineHeight: 27,
                  letterSpacing: -0.8,
                  color: parent.color.ink,
                }}>
                {'Pip is ready\nto play'}
              </Text>
            </View>
            <View style={{ position: 'absolute', left: 16, bottom: 16 }}>
              <Button
                label={name ? `Play with ${name}` : 'Play'}
                variant="gold"
                size="sm"
                icon="play-filled"
                disabled={!activeChild || handing}
                onPress={handOver}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginHorizontal: 2, marginBottom: 10 }}>
            <Text style={{ ...geist('600'), fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: parent.color.ink }}>
              {name ? `${name}'s lessons` : 'Lessons'}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Manage" onPress={() => router.push('/learn/child-lessons' as Href)} hitSlop={8}>
              <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink2 }}>Manage</Text>
            </Pressable>
          </View>

          {first ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={name ? `${name}'s lessons` : 'Lessons'}
              onPress={() => router.push('/learn/child-lessons' as Href)}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                ...shadow('e1'),
              }}>
              <StackedDiscs
                titles={upcoming.slice(0, 3).map((row) => row.skill_title || skillById.get(row.skill_id)?.title || '')}
                thumbs={upcoming.slice(0, 3).map((row) => skillById.get(row.skill_id)?.thumbnail_url)}
                categories={upcoming.slice(0, 3).map((row) => {
                  const skill = skillById.get(row.skill_id);
                  return cats.find((category) => category.id === skill?.category_id)?.name ?? '';
                })}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, letterSpacing: -0.2 }} numberOfLines={1}>
                  {firstTitle ? `${firstTitle} is next` : 'Next lesson'}
                </Text>
                {nextTitles.length ? (
                  <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }} numberOfLines={1}>
                    {nextTitles.length === 1 ? `Then ${nextTitles[0]}` : `Then ${nextTitles[0]} and ${nextTitles[1]}`}
                  </Text>
                ) : (
                  <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                    On {words.possessive} list
                  </Text>
                )}
              </View>
              <Icon name="chevron-right" size={16} color={parent.color.ink3} />
            </Pressable>
          ) : (
            <View
              style={{
                paddingVertical: 16,
                paddingHorizontal: 14,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                ...shadow('e1'),
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20 }}>No lessons yet</Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                {name
                  ? `Pick a few from the library. ${name} will see them next time ${words.subject} ${words.be === 'are' ? 'play' : 'plays'}.`
                  : 'Pick a few from the library.'}
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={weekTitle(words)}
            onPress={() => router.push('/learn/progress' as Href)}
            style={{
              marginTop: 8,
              paddingVertical: 10,
              paddingLeft: 12,
              paddingRight: 14,
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              ...shadow('e1'),
            }}>
            <Image source={learnArt.sprout} style={{ width: 40, height: 40 }} contentFit="contain" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, letterSpacing: -0.2 }}>{weekTitle(words)}</Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                {weekBody(words)}
              </Text>
            </View>
            <WeekSpark />
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginHorizontal: 2, marginBottom: 10 }}>
            <Text style={{ ...geist('600'), fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: parent.color.ink }}>
              Library
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`All ${totalLessons}`} onPress={() => openBrowse()} hitSlop={8}>
              <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink2 }}>
                {totalLessons > 0 ? `All ${totalLessons}` : 'All'}
              </Text>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 8 }}>
            {cats.map((category, index) => {
              const width = layout.device === 'tablet' ? '31.5%' : '31.5%';
              const color = categoryTileColor(category.name, index);
              const local = categoryArt(category.name);
              const count = category.skill_count ?? skills.filter((skill) => skill.category_id === category.id).length;
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="button"
                  accessibilityLabel={category.name}
                  onPress={() => openBrowse(category.id)}
                  style={{
                    width,
                    height: 140,
                    borderRadius: 22,
                    backgroundColor: color,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.03)',
                    padding: 12,
                    overflow: 'hidden',
                  }}>
                  {category.thumbnail_url || local ? (
                    <Image
                      source={category.thumbnail_url ? { uri: category.thumbnail_url } : local!}
                      style={{ position: 'absolute', right: 6, top: 6, width: 58, height: 58 }}
                      contentFit="contain"
                    />
                  ) : null}
                  <Text
                    style={{
                      position: 'absolute',
                      left: 12,
                      bottom: 28,
                      right: 8,
                      ...geist('600'),
                      fontSize: 14,
                      lineHeight: 17,
                      letterSpacing: -0.2,
                      color: parent.color.ink,
                    }}
                    numberOfLines={2}>
                    {category.name}
                  </Text>
                  <Text style={{ position: 'absolute', left: 12, bottom: 11, ...geist('400'), fontSize: 12, color: parent.color.ink3 }}>
                    {lessonsLine(count)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function StackedDiscs({
  titles,
  thumbs,
  categories,
}: {
  titles: string[];
  thumbs: (string | null | undefined)[];
  categories: string[];
}) {
  const colors = [parent.tile.peach, parent.tile.sage, parent.tile.butter];
  return (
    <View style={{ flexDirection: 'row', width: 44 + Math.max(0, titles.length - 1) * 32 }}>
      {titles.map((title, index) => (
        <View
          key={`${title}-${index}`}
          style={{
            width: 44,
            height: 44,
            borderRadius: 13,
            backgroundColor: colors[index % colors.length],
            marginLeft: index === 0 ? 0 : -12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: '#FFFFFF',
            overflow: 'hidden',
          }}>
          <LessonMark
            title={title}
            categoryName={categories[index] ?? ''}
            uri={thumbs[index]}
            size={37}
            letter={
              <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{(title || '?').slice(0, 1)}</Text>
            }
          />
        </View>
      ))}
    </View>
  );
}

function WeekSpark() {
  return (
    <View style={{ width: 74, height: 30, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 2, right: 2, top: 14, height: 1.2, backgroundColor: '#B9AD9B', opacity: 0.7 }} />
      {[8, 18, 37, 56, 66].map((x, index) => (
        <View
          key={x}
          style={{
            position: 'absolute',
            left: x - 3,
            top: 9 + Math.abs(2 - index) * 1.5,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: '#F2B544',
          }}
        />
      ))}
    </View>
  );
}
