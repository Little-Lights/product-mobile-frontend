import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { listCategories, listLibrary, scheduleLessonsBulk, type TimeOfDay } from '@/api/endpoints/learning';
import { isOffline, messageFor } from '@/api/errors';
import type { CategoryRead, ChildRead, SkillRead } from '@/api/schemas';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import {
  ALL_DAYS,
  TIMES,
  WEEK,
  scheduleTitle,
  wordsFor,
  type TimeId,
} from '@/constants/profile-catalog';
import { questionsLine } from '@/features/learn/lib/catalog';
import { categoryArt, LessonMark } from '@/features/learn/lib/lesson-art';
import { keys } from '@/queries/keys';
import { refreshChildPlans } from '@/queries/refresh-plans';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import {
  LoadingSetup,
  NeedChild,
  PickChip,
  SaveError,
  SetupScreen,
  TILES,
  childLabel,
  clockArt,
  failureText,
  leave,
  readyHref,
  sproutArt,
  talkHref,
} from '@/features/onboarding/components/setup-chrome';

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
    queryKey: keys.libraryChild(child.id),
    queryFn: ({ signal }) => listLibrary(signal, { childId: child.id, ageFit: true }),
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
      refreshChildPlans(client, child.id);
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
