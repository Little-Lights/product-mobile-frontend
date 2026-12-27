import { apiFetch } from '@/api/client';
import { getStep } from '@/api/endpoints/games';
import { ApiError } from '@/api/errors';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  categoryListSchema,
  feedbackResultSchema,
  feedSchema,
  librarySchema,
  messageSchema,
  progressSchema,
  scheduleBulkSchema,
  scheduleListSchema,
  scheduleReadSchema,
  skillReadSchema,
  type CategoryRead,
  type SkillRead,
  type SkillStep,
} from '@/api/schemas';

export type TimeOfDay = 'MORNING' | 'AFTER_DINNER' | 'BEDTIME';

export function listCategories(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.learning.categories.path, { schema: categoryListSchema, signal });
}

let scannedSteps: SkillStep[] | null = null;
let scannedAt = 0;

async function loadAllSteps(signal?: AbortSignal): Promise<SkillStep[]> {
  if (scannedSteps && Date.now() - scannedAt < 60_000) return scannedSteps;
  const found: SkillStep[] = [];
  let misses = 0;
  for (let start = 1; start <= 400; start += 16) {
    if (signal?.aborted) break;
    const ids = Array.from({ length: 16 }, (_, index) => start + index);
    const rows = await Promise.all(
      ids.map((id) =>
        getStep(id, signal).catch(() => null),
      ),
    );
    let hits = 0;
    for (const row of rows) {
      if (!row) continue;
      found.push(row);
      hits += 1;
    }
    misses = hits === 0 ? misses + ids.length : 0;
    if (found.length > 0 && misses >= 32) break;
  }
  if (!signal?.aborted && found.length > 0) {
    scannedSteps = found;
    scannedAt = Date.now();
  }
  return found;
}

const CATEGORY_HINTS: Record<string, string[]> = {
  'eating and mealtimes': ['meal', 'food', 'spoon', 'fork', 'hungry', 'snack', 'plate', 'breakfast', 'lunch', 'dinner', 'chew', 'cup'],
  'feelings and calm': ['breath', 'angry', 'sad', 'happy', 'worried', 'calm', 'feelings'],
  'getting dressed': ['sock', 'shoe', 'shirt', 'coat', 'button', 'trouser', 'clothes', 'dress'],
  'school mornings': ['school', 'backpack'],
  'talking and asking': ['hello', 'please', 'thank', 'ask for'],
  toilet: ['toilet', 'potty', 'flush', 'wipe'],
  'washing and teeth': ['toothpaste', 'toothbrush', 'teeth', 'tooth', 'soap', 'bath', 'shampoo', 'rinse', 'spit', 'hands'],
};

function stepText(steps: SkillStep[]): string {
  return steps
    .map((step) => `${step.title ?? ''} ${step.description ?? ''}`)
    .join(' ')
    .toLowerCase();
}

function inferCategory(steps: SkillStep[], categories: CategoryRead[]): CategoryRead | null {
  const named = steps.flatMap((step) => step.categories ?? []).map((name) => name.trim()).filter(Boolean);
  for (const name of named) {
    const match = categories.find((category) => category.name.trim().toLowerCase() === name.toLowerCase());
    if (match) return match;
  }
  const hay = stepText(steps);
  let best: CategoryRead | null = null;
  let bestScore = 0;
  for (const category of categories) {
    const hints = CATEGORY_HINTS[category.name.trim().toLowerCase()] ?? [];
    const score = hints.reduce((sum, hint) => sum + (hay.includes(hint) ? 1 : 0), 0);
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : null;
}

const LESSON_TITLES: { title: string; hints: string[] }[] = [
  { title: 'Brushing teeth', hints: ['toothpaste', 'toothbrush', 'teeth', 'tooth'] },
  { title: 'Washing hands', hints: ['wash your hands', 'running water', 'between every finger'] },
  { title: 'Washing your face', hints: ['wash your face', 'face'] },
  { title: 'Bath time', hints: ['bath', 'wash your body'] },
  { title: 'Washing hair', hints: ['hair', 'shampoo'] },
  { title: 'Using the toilet', hints: ['toilet', 'potty', 'flush', 'wipe'] },
  { title: 'Getting dressed', hints: ['sock', 'shoe', 'shirt', 'coat', 'button'] },
  { title: 'Eating at the table', hints: ['spoon', 'fork', 'meal', 'hungry', 'plate'] },
  { title: 'Drinking from a cup', hints: ['cup', 'drink'] },
  { title: 'Calm breathing', hints: ['breath', 'calm', 'slow'] },
  { title: 'Naming feelings', hints: ['angry', 'sad', 'happy', 'worried', 'feel'] },
  { title: 'Saying hello', hints: ['hello', 'please', 'thank'] },
  { title: 'Getting ready for school', hints: ['school', 'backpack'] },
];

function fallbackTitle(steps: SkillStep[], categoryName: string): string {
  const hay = stepText(steps);
  let best = '';
  let bestScore = 0;
  for (const lesson of LESSON_TITLES) {
    const score = lesson.hints.reduce((sum, hint) => sum + (hay.includes(hint) ? 1 : 0), 0);
    if (score > bestScore) {
      best = lesson.title;
      bestScore = score;
    }
  }
  const detail = steps.map((step) => step.title?.trim() || '').find((title) => title && title.toLowerCase() !== best.toLowerCase());
  if (bestScore > 0 && detail) return `${best}: ${detail}`;
  if (bestScore > 0) return best;
  return detail || categoryName || 'Lesson';
}

function skillFromSteps(skillId: number, steps: SkillStep[], categories: CategoryRead[] = []): SkillRead {
  const video = steps.find((step) => step.video_url)?.video_url ?? null;
  const category = inferCategory(steps, categories);
  const categoryName = category?.name?.trim() || '';
  const thumb = steps.find((step) => step.thumbnail_url)?.thumbnail_url ?? null;
  return {
    id: skillId,
    title: fallbackTitle(steps, categoryName),
    overview: null,
    summary: null,
    category_id: category?.id ?? 0,
    category_ids: category ? [category.id] : [],
    categories: categoryName ? [categoryName] : [],
    thumbnail_url: thumb,
    video_url: video,
    steps,
    step_count: steps.length,
    has_game: steps.length > 0,
    question_count: steps.length,
  };
}

async function skillsFromSteps(signal?: AbortSignal) {
  const [steps, categoryPage] = await Promise.all([
    loadAllSteps(signal),
    listCategories(signal).catch(() => ({ categories: [] as CategoryRead[] })),
  ]);
  const grouped = new Map<number, SkillStep[]>();
  for (const step of steps) {
    if (step.skill_id == null) continue;
    const rows = grouped.get(step.skill_id) ?? [];
    rows.push(step);
    grouped.set(step.skill_id, rows);
  }
  return [...grouped.entries()]
    .map(([id, rows]) => skillFromSteps(id, rows.sort((a, b) => a.id - b.id), categoryPage.categories))
    .sort((a, b) => a.id - b.id);
}

export async function listLibrary(
  signal?: AbortSignal,
  options?: { childId?: number; ageFit?: boolean; categoryId?: number },
) {
  const query =
    (options?.childId && options.childId > 0) || options?.categoryId != null
      ? {
          child_id: options?.childId && options.childId > 0 ? options.childId : undefined,
          age_fit: options?.ageFit ? true : undefined,
          category_id: options?.categoryId,
        }
      : undefined;
  try {
    return await apiFetch('GET', ROUTES.learning.library.path, { schema: librarySchema, signal, query });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status < 500) throw error;
    try {
      return await apiFetch('GET', ROUTES.learning.skills.path, { schema: librarySchema, signal });
    } catch (listError) {
      if (!(listError instanceof ApiError) || listError.status < 500) throw error;
    }
    const skills = await skillsFromSteps(signal);
    if (skills.length === 0) throw error;
    return { skills };
  }
}

export async function getSkill(skillId: number, signal?: AbortSignal): Promise<SkillRead> {
  try {
    return await apiFetch('GET', `/api/learning/skills/${pathId(skillId)}`, {
      schema: skillReadSchema,
      signal,
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status < 500) throw error;
    const skills = await skillsFromSteps(signal);
    const skill = skills.find((row) => row.id === skillId);
    if (!skill) throw error;
    return skill;
  }
}

export async function getFeed(childId: number, signal?: AbortSignal) {
  try {
    return await apiFetch('GET', `/api/learning/children/${pathId(childId)}/feed`, {
      schema: feedSchema,
      signal,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { child_id: childId, continue: [], recommended: [] };
    }
    throw error;
  }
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
