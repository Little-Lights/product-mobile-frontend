import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { listSchedule } from '@/api/endpoints/learning';
import { patchDayItem } from '@/api/endpoints/routine';
import { ApiError, messageFor } from '@/api/errors';
import type { DayItem, ScheduleRead } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { itemArt } from '@/features/today/lib/art';
import { clock, deviceTimeZone, formatDays, shortVisitWhen } from '@/features/today/lib/format';
import { readPaused, writePaused } from '@/features/learn/stores/pause-store';
import { dayItemHref, lessonItemId } from '@/features/today/lib/lessons';
import { useDayItems } from '@/queries/use-day';
import { useRefreshPlans } from '@/queries/use-week';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

function scheduleSummary(item: DayItem): string {
  const time = clock(item.time_local, true);
  if (item.on_date) {
    return `${shortVisitWhen(item.on_date)} · ${time}`;
  }
  const days = formatDays(item.days ?? [], 'short');
  return days ? `${days} · ${time}` : time;
}

function kindTag(kind: string): string {
  if (kind === 'APPOINTMENT') return 'Appointment';
  if (kind === 'REMINDER') return 'Reminder';
  if (kind === 'LESSON') return 'Lesson';
  return 'Routine';
}

export function ScheduleSheet({
  visible,
  childId,
  childName,
  selectedDate,
  onClose,
}: {
  visible: boolean;
  childId: number;
  childName: string;
  selectedDate: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const allItems = useDayItems(visible ? childId : 0);
  const refreshPlans = useRefreshPlans(childId);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [lessons, setLessons] = useState<DayItem[]>([]);

  useEffect(() => {
    if (!visible || childId < 1) return;
    let live = true;
    void Promise.all([listSchedule(childId), readPaused(childId)])
      .then(([page, paused]) => {
        if (!live) return;
        const pausedIds = new Set(paused.map((row) => row.scheduleId));
        const pausedSkills = new Set(paused.map((row) => row.skillId));
        const times: Record<string, string> = { MORNING: '08:00', AFTER_DINNER: '18:00', BEDTIME: '20:00' };
        setLessons(
          page.schedule.map((row: ScheduleRead) => ({
            id: lessonItemId(row.id),
            child_id: childId,
            kind: 'LESSON',
            title: row.skill_title?.trim() || 'Lesson',
            icon: 'play',
            detail: null,
            routine_id: null,
            skill_id: row.skill_id,
            days: row.days ?? [],
            on_date: null,
            time_local: times[row.time_of_day ?? ''] ?? '08:00',
            timezone: deviceTimeZone(),
            remind: true,
            paused: Boolean(row.paused) || pausedIds.has(row.id) || pausedSkills.has(row.skill_id),
          })),
        );
      })
      .catch(() => {
        if (live) setLessons([]);
      });
    return () => {
      live = false;
    };
  }, [visible, childId, busyId]);

  const items = [...(allItems.data?.items ?? []), ...lessons];
  const activeItems = items.filter((row) => !row.paused);
  const pausedItems = items.filter((row) => Boolean(row.paused));
  const tablet = layout.device === 'tablet';

  async function togglePaused(item: DayItem) {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      const nextPaused = !item.paused;
      if (item.kind === 'LESSON' || item.id < 0) {
        const scheduleId = Math.abs(item.id);
        const current = await readPaused(childId);
        const next = nextPaused
          ? [...current.filter((row) => row.scheduleId !== scheduleId), { scheduleId, skillId: item.skill_id ?? 0, at: new Date().toISOString() }]
          : current.filter((row) => row.scheduleId !== scheduleId && row.skillId !== (item.skill_id ?? 0));
        await writePaused(childId, next.filter((row) => row.skillId > 0));
        setLessons((rows) => rows.map((row) => (row.id === item.id ? { ...row, paused: nextPaused } : row)));
      } else {
        await patchDayItem(item.id, { paused: nextPaused });
      }
      refreshPlans(item.id > 0 ? item.id : undefined);
      toast.show({
        title: nextPaused ? `Hidden "${item.title}" from Today` : `"${item.title}" is back on Today`,
        place: 'bottom',
      });
    } catch (error) {
      const msg = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      toast.show({ title: msg });
    } finally {
      setBusyId(null);
    }
  }

  function openItem(item: DayItem) {
    onClose();
    router.push(dayItemHref(item, item.on_date ?? selectedDate));
  }

  function renderRow(item: DayItem, index: number) {
    const art = itemArt(item.icon);
    const paused = Boolean(item.paused);
    const working = busyId === item.id;
    return (
      <View
        key={item.id}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 11,
          paddingHorizontal: 14,
          borderTopWidth: index === 0 ? 0 : 1,
          borderTopColor: parent.color.border,
          opacity: paused ? 0.75 : 1,
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.title}`}
          onPress={() => openItem(item)}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minWidth: 0 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: art.fill,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {art.source ? (
              <Image source={art.source} style={{ width: 34, height: 34 }} contentFit="contain" />
            ) : (
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2 }}>
                {(item.title.slice(0, 1) || '').toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={{ marginTop: 2, ...geist('400'), fontSize: 12.5, color: parent.color.ink2 }}>
              {kindTag(item.kind)} · {scheduleSummary(item)}
            </Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={paused ? `Show ${item.title} on Today` : `Hide ${item.title} from Today`}
          disabled={working}
          onPress={() => void togglePaused(item)}
          style={{
            height: 32,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: paused ? parent.color.surface2 : parent.color.ink,
            borderWidth: 1,
            borderColor: paused ? parent.color.border2 : parent.color.ink,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: working ? 0.5 : 1,
          }}>
          <Text style={{ ...geist('600'), fontSize: 12, color: paused ? parent.color.ink2 : '#FFFFFF' }}>
            {paused ? 'Hidden' : 'Showing'}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: tablet ? 'center' : 'flex-end', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close schedule manager"
          onPress={onClose}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }}
        />
        <View
          style={{
            width: tablet ? Math.min(540, layout.width - 48) : '100%',
            maxHeight: layout.height * 0.86,
            backgroundColor: parent.color.bg,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderBottomLeftRadius: tablet ? 28 : 0,
            borderBottomRightRadius: tablet ? 28 : 0,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: 24,
            ...shadow('e2'),
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 20, letterSpacing: -0.4, color: parent.color.ink }}>
                {childName ? `${childName}'s schedule` : 'Schedule visibility'}
              </Text>
              <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13.5, color: parent.color.ink2 }}>
                Choose what shows on Today, or tap an item to edit its days or date.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name="close-x" size={16} color={parent.color.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
            {allItems.isPending && !allItems.data ? <SkeletonRows rows={4} /> : null}

            {!allItems.isPending && items.length === 0 ? (
              <View
                style={{
                  marginTop: 8,
                  padding: 18,
                  borderRadius: 20,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  alignItems: 'center',
                }}>
                <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>No scheduled items yet</Text>
                <Text style={{ marginTop: 4, ...geist('400'), fontSize: 13.5, color: parent.color.ink2, textAlign: 'center' }}>
                  Add a routine, reminder, or appointment and decide which days or date it appears on.
                </Text>
              </View>
            ) : null}

            {activeItems.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text
                  variant="label"
                  style={{
                    marginBottom: 8,
                    marginHorizontal: 2,
                    color: parent.color.ink3,
                    letterSpacing: 0.78,
                    textTransform: 'uppercase',
                  }}>
                  Showing ({activeItems.length})
                </Text>
                <View
                  style={{
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    borderRadius: 20,
                    overflow: 'hidden',
                    ...shadow('e1'),
                  }}>
                  {activeItems.map((item, idx) => renderRow(item, idx))}
                </View>
              </View>
            ) : null}

            {pausedItems.length > 0 ? (
              <View style={{ marginTop: 16 }}>
                <Text
                  variant="label"
                  style={{
                    marginBottom: 8,
                    marginHorizontal: 2,
                    color: parent.color.ink3,
                    letterSpacing: 0.78,
                    textTransform: 'uppercase',
                  }}>
                  Hidden / paused ({pausedItems.length})
                </Text>
                <View
                  style={{
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    borderRadius: 20,
                    overflow: 'hidden',
                  }}>
                  {pausedItems.map((item, idx) => renderRow(item, idx))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={{ marginTop: 14, flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                label="Add routine / reminder"
                onPress={() => {
                  onClose();
                  router.push(`/add/routine?date=${selectedDate}` as Href);
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
