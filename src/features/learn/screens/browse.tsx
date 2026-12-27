import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteSchedule,
  listCategories,
  listLibrary,
  scheduleLessonsBulk,
  type TimeOfDay,
} from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { SkillRead } from '@/api/schemas';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { linesFor } from '@/utils/child-lines';
import { categoryArt, categoryTileColor, minutesGamesLine, questionsLine, TILES } from '@/features/learn/lib/catalog';
import { LessonMark } from '@/features/learn/lib/lesson-art';
import { LearnDock, LearnEnter, LearnPop, LearnPress, useLearnPresence } from '@/features/learn/components/motion';
import { ALL_DAYS, TIMES, WEEK, type TimeId } from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { refreshChildPlans } from '@/queries/refresh-plans';
import { useSchedule } from '@/queries/use-kid';
import { useOnline } from '@/queries/use-online';
import { useMe } from '@/queries/use-me';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

function paramOne(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function LearnBrowse() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const params = useLocalSearchParams<{ categoryId?: string; q?: string }>();
  const { activeChild } = useSession();
  const me = useMe();
  const userId = me.data?.user.id ?? 0;
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');

  const initialCategory = Number(paramOne(params.categoryId) ?? 0);
  const [query, setQuery] = useState(paramOne(params.q) ?? '');
  const [debounced, setDebounced] = useState(query.trim());
  const [categoryIds, setCategoryIds] = useState<number[]>(
    Number.isInteger(initialCategory) && initialCategory !== 0 ? [initialCategory] : [],
  );
  const [picked, setPicked] = useState<number[]>([]);
  const [sheet, setSheet] = useState(false);
  const [days, setDays] = useState<string[]>([...ALL_DAYS]);
  const [time, setTime] = useState<TimeId>('AFTER_DINNER');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const categories = useQuery({
    queryKey: keys.categories,
    queryFn: ({ signal }) => listCategories(signal),
  });
  const authoredOnly = categoryIds.length === 1 && categoryIds[0] === -1;
  const library = useQuery({
    queryKey: childId > 0 ? keys.libraryChild(childId, authoredOnly ? -1 : undefined) : keys.library,
    queryFn: ({ signal }) =>
      listLibrary(signal, {
        childId: childId > 0 ? childId : undefined,
        ageFit: childId > 0,
        categoryId: authoredOnly ? -1 : undefined,
      }),
  });
  const schedule = useSchedule(childId);

  const cats = categories.data?.categories ?? [];
  const scheduledTitles = useMemo(() => {
    const map = new Map<number, string>();
    for (const row of schedule.data?.schedule ?? []) {
      const title = row.skill_title?.trim();
      if (title) map.set(row.skill_id, title);
    }
    return map;
  }, [schedule.data]);
  const skills = useMemo(
    () =>
      (library.data?.skills ?? []).map((skill) => ({
        ...skill,
        title: scheduledTitles.get(skill.id) || skill.title,
      })),
    [library.data?.skills, scheduledTitles],
  );
  const addedIds = useMemo(
    () => new Set((schedule.data?.schedule ?? []).map((row) => row.skill_id)),
    [schedule.data],
  );
  const skillMap = useMemo(() => new Map(skills.map((skill) => [skill.id, skill])), [skills]);

  const filtered = useMemo(() => {
    let rows = skills;
    if (categoryIds.length && !authoredOnly) {
      const set = new Set(categoryIds);
      rows = rows.filter((skill) => {
        if (set.has(-1) && Number(skill.created_by) === Number(userId)) return true;
        return set.has(skill.category_id) || (skill.category_ids ?? []).some((id) => set.has(id));
      });
    }
    if (debounced.length >= 2) {
      const needle = debounced.toLowerCase();
      rows = rows.filter(
        (skill) =>
          skill.title.toLowerCase().includes(needle) ||
          (skill.overview ?? '').toLowerCase().includes(needle) ||
          (skill.summary ?? '').toLowerCase().includes(needle),
      );
    }
    return rows;
  }, [skills, categoryIds, debounced, userId, authoredOnly]);

  const ready = !!categories.data && !!library.data;
  const loading = (categories.isLoading || library.isLoading) && !ready;
  const failed = (categories.isError || library.isError) && !ready;
  const picking = picked.length > 0;
  const areaCount = categoryIds.length;

  function retry() {
    void categories.refetch();
    void library.refetch();
    if (childId > 0) void schedule.refetch();
  }

  function toggleCategory(id: number) {
    setCategoryIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      return [...current, id];
    });
  }

  function togglePick(id: number) {
    if (addedIds.has(id)) return;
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

  async function addLessons() {
    if (!activeChild || !picked.length || !days.length) return;
    if (!online) {
      toast.show({ title: messageFor('offline') });
      return;
    }
    setSaving(true);
    try {
      const result = await scheduleLessonsBulk({
        child_id: activeChild.id,
        skill_ids: picked,
        days,
        time_of_day: time as TimeOfDay,
      });
      refreshChildPlans(client, activeChild.id);
      const added = result.added ?? [];
      const count = added.length || picked.length;
      setSheet(false);
      setPicked([]);
      router.push('/learn/child-lessons' as Href);
      toast.show({
        title: count === 1 ? '1 lesson added' : `${count} lessons added`,
        undo: () => {
          void Promise.all(added.map((row) => deleteSchedule(row.id).catch(() => undefined))).then(() =>
            refreshChildPlans(client, activeChild.id),
          );
        },
        dock: 'screen',
      });
    } catch (caught) {
      toast.show({
        title: caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'),
      });
    } finally {
      setSaving(false);
    }
  }

  const pickedSkills = picked.map((id) => skillMap.get(id)).filter(Boolean) as SkillRead[];
  const countLabel = picked.length === 1 ? 'Add 1 lesson' : `Add ${picked.length} lessons`;
  const dockMounted = useLearnPresence(picking);

  return (
    <Screen
      footer={
        dockMounted ? (
          <LearnDock show={picking}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 10,
              paddingLeft: 16,
              paddingRight: 10,
              borderRadius: 24,
              backgroundColor: parent.color.ink,
              ...shadow('e3'),
              maxWidth: layout.device === 'tablet' ? 520 : undefined,
              alignSelf: 'center',
              width: '100%',
            }}>
            <View style={{ flexDirection: 'row' }}>
              {pickedSkills.slice(0, 3).map((skill, index) => (
                <View
                  key={skill.id}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: TILES[index % TILES.length],
                    marginLeft: index === 0 ? 0 : -10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: parent.color.ink,
                    overflow: 'hidden',
                  }}>
                  <LessonMark
                    title={skill.title}
                    categoryName={cats.find((row) => row.id === skill.category_id)?.name ?? ''}
                    uri={mediaUrl(skill.thumbnail_url)}
                    size={30}
                    letter={<Text style={{ ...geist('600'), fontSize: 14, color: '#FFFFFF' }}>{skill.title.slice(0, 1)}</Text>}
                  />
                </View>
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: '#FFFFFF' }}>
                {picked.length === 1 ? '1 picked' : `${picked.length} picked`}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setPicked([])}>
                <Text style={{ ...geist('500'), fontSize: 12.5, color: 'rgba(255,255,255,0.65)', textDecorationLine: 'underline' }}>
                  Clear
                </Text>
              </Pressable>
            </View>
            <Button
              label={name ? `Add to ${name}` : 'Add'}
              variant="gold"
              size="sm"
              icon="plus-2"
              onPress={() => setSheet(true)}
              style={{ alignSelf: 'center' }}
            />
          </View>
          </LearnDock>
        ) : null
      }>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton
          name="back-chevron-left"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/learn' as Href))}
        />
        <View
          style={{
            flex: 1,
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
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search lessons"
            placeholderTextColor={parent.color.ink3}
            style={{
              flex: 1,
              fontFamily: geist('400').fontFamily,
              fontSize: 15.5,
              color: parent.color.ink,
              paddingVertical: 0,
            }}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
      </View>

      {!online ? <OfflineBanner onRetry={retry} /> : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
        style={{ marginHorizontal: -layout.pad, marginTop: 0 }}
        contentOffset={{ x: 0, y: 0 }}>
        <View style={{ width: layout.pad }} />
        <Chip label="All" on={!categoryIds.length} onPress={() => setCategoryIds([])} />
        {cats.map((category) => {
          const on = categoryIds.includes(category.id);
          const local = categoryArt(category.name);
          return (
            <Chip
              key={category.id}
              label={category.name}
              on={on}
              left={
                category.thumbnail_url || local ? (
                  <Image
                    source={mediaUrl(category.thumbnail_url) ? { uri: mediaUrl(category.thumbnail_url)! } : local!}
                    style={{ width: 24, height: 24 }}
                    contentFit="contain"
                  />
                ) : null
              }
              onPress={() => toggleCategory(category.id)}
            />
          );
        })}
        <View style={{ width: layout.pad }} />
      </ScrollView>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginHorizontal: 2, marginBottom: 8 }}>
        <Text
          style={{
            ...geist('600'),
            fontSize: 13,
            letterSpacing: 0.78,
            textTransform: 'uppercase',
            color: parent.color.ink3,
          }}>
          {filtered.length === 1 ? '1 lesson' : `${filtered.length} lessons`}
        </Text>
        <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
          {picking
            ? areaCount > 0
              ? `${areaCount} area${areaCount === 1 ? '' : 's'}`
              : ''
            : 'Tick a few to add them at once'}
        </Text>
      </View>

      {loading ? <SkeletonRows rows={5} /> : null}
      {failed ? (
        <ErrorState
          title="Lessons didn't load"
          body={
            name
              ? `Check your internet. ${name}'s lessons that are already on this phone still play.`
              : undefined
          }
          onRetry={retry}
        />
      ) : null}

      {!loading && !failed ? (
        <View
          style={{
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 22,
            overflow: 'hidden',
            ...shadow('e1'),
            marginBottom: picking ? 12 : 24,
          }}>
          {filtered.length === 0 ? (
            <View style={{ padding: 20 }}>
              <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.ink2, textAlign: 'center' }}>
                No lessons match.
              </Text>
            </View>
          ) : (
            filtered.map((skill, index) => {
              const added = addedIds.has(skill.id);
              const on = picked.includes(skill.id);
              const categoryName = cats.find((row) => row.id === skill.category_id)?.name ?? '';
              const color = categoryTileColor(categoryName, index);
              const meta = minutesGamesLine(skill.minutes, skill.question_count) || questionsLine(skill.question_count);
              return (
                <LearnEnter key={skill.id} delay={Math.min(index, 8) * 30}>
                <LearnPress
                  accessibilityRole="button"
                  accessibilityLabel={skill.title}
                  onPress={() =>
                    router.push({ pathname: '/learn/lesson/[id]', params: { id: String(skill.id) } } as Href)
                  }
                  onLongPress={() => togglePick(skill.id)}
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
                  <LessonDisc title={skill.title} categoryName={categoryName} uri={mediaUrl(skill.thumbnail_url)} color={color} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2 }} numberOfLines={1}>
                      {skill.title}
                    </Text>
                    {meta ? (
                      <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                        {meta}
                      </Text>
                    ) : null}
                  </View>
                  {added ? (
                    <View
                      style={{
                        height: 24,
                        borderRadius: 999,
                        paddingHorizontal: 9,
                        backgroundColor: parent.color.successSoft,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                      }}>
                      <Icon name="tick" size={11} color={parent.color.success} />
                      <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.success }}>Added</Text>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`Select ${skill.title}`}
                      hitSlop={8}
                      onPress={() => togglePick(skill.id)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? parent.color.ink : '#FFFFFF',
                        borderWidth: on ? 0 : 1.5,
                        borderColor: parent.color.border2,
                      }}>
                      <LearnPop show={on}>
                        <Icon name="tick" size={14} color="#FFFFFF" />
                      </LearnPop>
                    </Pressable>
                  )}
                </LearnPress>
                </LearnEnter>
              );
            })
          )}
        </View>
      ) : null}

      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row' }}>
            {pickedSkills.slice(0, 3).map((skill, index) => (
              <View
                key={skill.id}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  backgroundColor: TILES[index % TILES.length],
                  marginLeft: index === 0 ? 0 : -12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: '#FFFFFF',
                  overflow: 'hidden',
                }}>
                <LessonMark
                  title={skill.title}
                  categoryName={cats.find((row) => row.id === skill.category_id)?.name ?? ''}
                  uri={mediaUrl(skill.thumbnail_url)}
                  size={37}
                  letter={<Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{skill.title.slice(0, 1)}</Text>}
                />
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                ...geist('600'),
                fontSize: 11.5,
                lineHeight: 16,
                letterSpacing: 0.92,
                textTransform: 'uppercase',
                color: '#9A4624',
              }}>
              {name ? `Add to ${name}` : 'Add lessons'}
            </Text>
            <Text style={{ ...geist('600'), fontSize: 17, letterSpacing: -0.3 }}>
              {picked.length === 1 ? '1 lesson' : `${picked.length} lessons`}
            </Text>
          </View>
          <IconButton name="close-x-thin" label="Close" size={36} iconSize={15} onPress={() => setSheet(false)} />
        </View>

        <Text style={{ marginTop: 18, ...geist('600'), fontSize: 24, lineHeight: 29, letterSpacing: -0.7, color: parent.color.ink }}>
          {`When should ${words.subject} play them?`}
        </Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 }}>
          <Text variant="label">Days</Text>
          {days.length >= WEEK.length ? (
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink3 }}>Every day</Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEK.map((day) => {
            const on = days.includes(day.api);
            return (
              <LearnPress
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
                <Text style={{ ...geist('600'), fontSize: 14, color: on ? '#FFFFFF' : parent.color.ink2 }}>{day.letter}</Text>
              </LearnPress>
            );
          })}
        </View>

        <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
          Time of day
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TIMES.map((item) => {
            const on = time === item.id;
            return (
              <LearnPress
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setTime(item.id)}
                style={{
                  height: 38,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: on ? parent.color.ink : parent.color.border2,
                  backgroundColor: on ? parent.color.ink : parent.color.surface,
                  paddingHorizontal: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{item.label}</Text>
              </LearnPress>
            );
          })}
        </View>

        <View style={{ marginTop: 20 }}>
          <Button label={countLabel} loading={saving} disabled={saving || !picked.length} onPress={() => void addLessons()} />
        </View>
        <Text style={{ textAlign: 'center', marginTop: 10, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
          {`They go after ${words.possessive} other lessons. You can change this any time.`}
        </Text>
      </BottomSheet>
    </Screen>
  );
}

function Chip({
  label,
  on,
  left,
  onPress,
}: {
  label: string;
  on?: boolean;
  left?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <LearnPress
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        height: 36,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? parent.color.ink : parent.color.border2,
        backgroundColor: on ? parent.color.ink : parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingLeft: left ? 4 : 13,
        paddingRight: 13,
      }}>
      {left}
      <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }} numberOfLines={1}>
        {label}
      </Text>
    </LearnPress>
  );
}

function LessonDisc({
  title,
  categoryName,
  uri,
  color,
}: {
  title: string;
  categoryName: string;
  uri?: string | null;
  color: string;
}) {
  return (
    <View style={{ width: 52, height: 52, borderRadius: 15, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <LessonMark
        title={title}
        categoryName={categoryName}
        uri={uri}
        size={44}
        letter={
          <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>{title.slice(0, 1).toUpperCase()}</Text>
        }
      />
    </View>
  );
}
