import type { Href } from 'expo-router';

import { listSchedule } from '@/api/endpoints/learning';
import type { DayItem, DayPlan, ScheduleRead, WeekPlan } from '@/api/schemas';
import { readPaused } from '@/features/learn/stores/pause-store';
import { readLessonMarks, type LessonMark } from '@/features/today/lib/lesson-marks';
import { dayKeyFromIso, deviceTimeZone } from '@/features/today/lib/format';

const LESSON_TIMES: Record<string, string> = {
  MORNING: '08:00',
  AFTER_DINNER: '18:00',
  BEDTIME: '20:00',
};

export function lessonItemId(scheduleId: number): number {
  return -Math.abs(scheduleId);
}

export function isLessonItem(item: DayItem): boolean {
  return item.kind === 'LESSON' || (item.skill_id ?? 0) > 0;
}

export function dayItemHref(item: DayItem, on?: string): Href {
  if (isLessonItem(item)) {
    return (on ? `/item/${item.id}?on=${on}` : `/item/${item.id}`) as Href;
  }
  if (item.kind === 'APPOINTMENT') {
    return (on ? `/visit/${item.id}?on=${on}` : `/visit/${item.id}`) as Href;
  }
  return (on ? `/item/${item.id}?on=${on}` : `/item/${item.id}`) as Href;
}

function lessonTime(timeOfDay: string | null | undefined): string {
  return LESSON_TIMES[timeOfDay ?? ''] ?? LESSON_TIMES.MORNING;
}

function lessonOnDate(row: ScheduleRead, iso: string): boolean {
  if (row.paused) return false;
  const days = row.days ?? [];
  if (days.length === 0) return true;
  return days.includes(dayKeyFromIso(iso));
}

function toLessonItem(row: ScheduleRead, childId: number): DayItem {
  const days = row.days ?? [];
  return {
    id: lessonItemId(row.id),
    child_id: childId,
    kind: 'LESSON',
    title: row.skill_title?.trim() || 'Lesson',
    icon: 'play',
    detail: null,
    routine_id: null,
    skill_id: row.skill_id,
    days,
    on_date: null,
    time_local: lessonTime(row.time_of_day),
    timezone: deviceTimeZone(),
    remind: true,
    paused: Boolean(row.paused),
  };
}

function sortItems(items: DayItem[]): DayItem[] {
  return [...items].sort((a, b) => a.time_local.localeCompare(b.time_local) || a.id - b.id);
}

function applyLessonMarks(plan: DayPlan, marks: LessonMark[]): DayPlan {
  const lessonIds = new Set(plan.items.filter((item) => isLessonItem(item)).map((item) => item.id));
  const extra = marks
    .filter((mark) => mark.onDate === plan.date && lessonIds.has(lessonItemId(mark.scheduleId)))
    .filter((mark) => !plan.occurrences.some((row) => row.day_item_id === lessonItemId(mark.scheduleId)))
    .map((mark) => ({
      id: -1_000_000 - mark.scheduleId,
      day_item_id: lessonItemId(mark.scheduleId),
      child_id: plan.child_id ?? 0,
      routine_id: null,
      on_date: mark.onDate,
      state: mark.state,
    }));
  if (extra.length === 0) return plan;
  const next = { ...plan, occurrences: [...plan.occurrences, ...extra] };
  return { ...next, up_next_id: upNextId(next) };
}

function upNextId(plan: DayPlan): number | null {
  const marked = new Set(plan.occurrences.map((row) => row.day_item_id));
  return plan.items.find((item) => !marked.has(item.id))?.id ?? null;
}

function hasSkill(items: DayItem[], skillId: number): boolean {
  return items.some((item) => isLessonItem(item) && item.skill_id === skillId);
}

function dropPausedLessons(plan: DayPlan, pausedSkills: Set<number>): DayPlan {
  if (pausedSkills.size === 0) return plan;
  const items = plan.items.filter((item) => !isLessonItem(item) || !pausedSkills.has(item.skill_id ?? 0));
  if (items.length === plan.items.length) return plan;
  const next = { ...plan, items };
  return { ...next, up_next_id: upNextId(next) };
}

export function mergeLessonsIntoDay(
  plan: DayPlan,
  schedule: ScheduleRead[],
  childId: number,
  pausedSkills: Set<number> = new Set(),
): DayPlan {
  const visible = dropPausedLessons(plan, pausedSkills);
  const extra = schedule
    .filter((row) => lessonOnDate(row, visible.date) && !hasSkill(visible.items, row.skill_id))
    .map((row) => toLessonItem(row, childId));
  if (extra.length === 0) return visible;
  const items = sortItems([...visible.items, ...extra]);
  const next = { ...visible, items };
  return { ...next, up_next_id: upNextId(next) };
}

export function mergeLessonsIntoWeek(
  plan: WeekPlan,
  schedule: ScheduleRead[],
  pausedSkills: Set<number> = new Set(),
): WeekPlan {
  const days = plan.days.map((day) => mergeLessonsIntoDay(day, schedule, plan.child_id, pausedSkills));
  return {
    ...plan,
    days,
    empty: !days.some((day) => day.items.length > 0),
  };
}

async function loadLessonSource(
  childId: number,
  signal?: AbortSignal,
 ): Promise<{ schedule: ScheduleRead[]; pausedSkills: Set<number>; marks: LessonMark[] }> {
  const [page, paused, marks] = await Promise.all([listSchedule(childId, signal), readPaused(childId), readLessonMarks(childId)]);
  const pausedIds = new Set(paused.map((row) => row.scheduleId));
  const pausedSkills = new Set(paused.map((row) => row.skillId));
  return {
    schedule: page.schedule.filter((row) => !row.paused && !pausedIds.has(row.id)),
    pausedSkills,
    marks,
  };
}

export async function withDayLessons(childId: number, plan: DayPlan, signal?: AbortSignal): Promise<DayPlan> {
  try {
    const source = await loadLessonSource(childId, signal);
    return applyLessonMarks(mergeLessonsIntoDay(plan, source.schedule, childId, source.pausedSkills), source.marks);
  } catch {
    return plan;
  }
}

export async function withWeekLessons(childId: number, plan: WeekPlan, signal?: AbortSignal): Promise<WeekPlan> {
  try {
    const source = await loadLessonSource(childId, signal);
    const merged = mergeLessonsIntoWeek(plan, source.schedule, source.pausedSkills);
    return { ...merged, days: merged.days.map((day) => applyLessonMarks(day, source.marks)) };
  } catch {
    return plan;
  }
}
