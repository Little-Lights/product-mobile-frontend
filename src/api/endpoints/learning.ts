import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  categoryListSchema,
  feedbackResultSchema,
  gameReadSchema,
  librarySchema,
  messageSchema,
  progressSchema,
  scheduleBulkSchema,
  scheduleListSchema,
  scheduleReadSchema,
  skillReadSchema,
} from '@/api/schemas';

export type TimeOfDay = 'MORNING' | 'AFTER_DINNER' | 'BEDTIME';

export function listCategories(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.learning.categories.path, { schema: categoryListSchema, signal });
}

export function listLibrary(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.learning.library.path, { schema: librarySchema, signal });
}

export function getSkill(skillId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/learning/skills/${pathId(skillId)}`, {
    schema: skillReadSchema,
    signal,
  });
}

export function getGame(skillId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/game/skill/${pathId(skillId)}`, {
    schema: gameReadSchema,
    signal,
  });
}

export function listSchedule(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/learning/children/${pathId(childId)}/schedule`, {
    schema: scheduleListSchema,
    signal,
  });
}

export function createSchedule(
  input: { child_id: number; skill_id: number; days: string[]; time_of_day: TimeOfDay },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.learning.schedule.path, {
    body: input,
    schema: scheduleReadSchema,
    signal,
  });
}

export function patchSchedule(
  scheduleId: number,
  input: { days?: string[]; time_of_day?: TimeOfDay },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `/api/learning/schedule/${pathId(scheduleId)}`, {
    body: input,
    schema: scheduleReadSchema,
    signal,
  });
}

export function getProgress(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/learning/children/${pathId(childId)}/progress`, {
    schema: progressSchema,
    signal,
  });
}

export function deleteSchedule(scheduleId: number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/learning/schedule/${pathId(scheduleId)}`, {
    schema: messageSchema,
    signal,
  });
}

export function sendIdea(feedback: string, signal?: AbortSignal) {
  const form = new FormData();
  form.append('category', 'COURSE_REQUEST');
  form.append('feedback', feedback);
  return apiFetch('POST', ROUTES.learning.feedback.path, {
    form,
    schema: feedbackResultSchema,
    signal,
  });
}

export function scheduleLessonsBulk(
  input: { child_id: number; skill_ids: number[]; days: string[]; time_of_day: TimeOfDay },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.learning.scheduleBulk.path, {
    body: input,
    schema: scheduleBulkSchema,
    signal,
  });
}
