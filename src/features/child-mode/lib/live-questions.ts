import { useQuery } from '@tanstack/react-query';

import { getPlay } from '@/api/endpoints/games';
import { listLibrary, listSchedule } from '@/api/endpoints/learning';
import type { GameQuestion } from '@/api/schemas';
import { questionKind, type QuestionKind } from '@/features/learn/lib/question-kind';
import { keys } from '@/queries/keys';

export type LiveQuestion = {
  question: GameQuestion;
  skillId: number;
  skillTitle?: string;
};

/** Fisher-Yates shuffle returning a new array. */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

const MAX_SKILLS = 8;

async function fetchLiveQuestions(
  childId: number,
  kind: QuestionKind,
  signal?: AbortSignal,
): Promise<LiveQuestion[]> {
  if (childId <= 0) return [];
  const skillMap = new Map<number, string | undefined>();

  try {
    const sched = await listSchedule(childId, signal);
    for (const row of sched.schedule ?? []) {
      if (row.paused) continue;
      if (row.skill_id > 0 && !skillMap.has(row.skill_id)) {
        skillMap.set(row.skill_id, row.skill_title?.trim() || undefined);
      }
      if (skillMap.size >= MAX_SKILLS) break;
    }
  } catch {
    // Fall back to library skills if schedule fails.
  }

  if (skillMap.size < MAX_SKILLS) {
    try {
      const lib = await listLibrary(signal);
      for (const skill of lib.skills ?? []) {
        if (skill.has_game === false) continue;
        if (skill.id > 0 && !skillMap.has(skill.id)) {
          skillMap.set(skill.id, skill.title?.trim() || undefined);
        }
        if (skillMap.size >= MAX_SKILLS) break;
      }
    } catch {
      // Proceed with whatever scheduled skills we already found.
    }
  }

  const entries = [...skillMap.entries()];
  if (entries.length === 0) return [];

  const plays = await Promise.allSettled(
    entries.map(async ([skillId, skillTitle]) => {
      const data = await getPlay(skillId, childId, signal);
      return { skillId, skillTitle, questions: data.game?.questions ?? [] };
    }),
  );

  const seen = new Set<number>();
  const collected: LiveQuestion[] = [];

  for (const outcome of plays) {
    if (outcome.status !== 'fulfilled') continue;
    const { skillId, skillTitle, questions } = outcome.value;
    for (const question of questions) {
      if (seen.has(question.id)) continue;
      if (questionKind(question) !== kind) continue;
      if ((kind === 'QUIZ' || kind === 'IMAGE_GUESS') && (question.options?.length ?? 0) < 2) {
        continue;
      }
      if (kind === 'SPELLING' && (question.letters?.length ?? 0) === 0) {
        continue;
      }
      seen.add(question.id);
      collected.push({ question, skillId, skillTitle });
    }
  }

  return collected;
}

export function useLiveQuestions(childId: number, kind: QuestionKind) {
  const query = useQuery({
    queryKey: keys.liveQuestions(childId, kind),
    queryFn: ({ signal }) => fetchLiveQuestions(childId, kind, signal),
    enabled: childId > 0,
    staleTime: 60_000,
  });

  return {
    questions: query.data ?? [],
    isLoading: query.isPending && !query.data,
    refetch: query.refetch,
  };
}
