import type { GameQuestion, PlayScore } from '@/api/schemas';

export const QUESTION_TYPES = ['QUIZ', 'IMAGE_GUESS', 'SPELLING', 'DRAWING'] as const;
export type QuestionKind = (typeof QUESTION_TYPES)[number];

const BY_ID: Record<number, QuestionKind> = {
  1: 'QUIZ',
  2: 'SPELLING',
  3: 'DRAWING',
  4: 'IMAGE_GUESS',
};

export function questionKind(
  question: Pick<GameQuestion, 'question_type' | 'options' | 'letters'> | null | undefined,
): QuestionKind {
  const raw = question?.question_type;
  if (typeof raw === 'number' && BY_ID[raw]) return BY_ID[raw];
  const key = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (key === 'QUIZ' || key === 'IMAGE_GUESS' || key === 'SPELLING' || key === 'DRAWING') return key;
  if ((question?.options?.length ?? 0) > 0) return 'QUIZ';
  if ((question?.letters?.length ?? 0) > 0) return 'SPELLING';
  return 'QUIZ';
}

export function isChoiceQuestion(kind: QuestionKind) {
  return kind === 'QUIZ' || kind === 'IMAGE_GUESS';
}

export function readPlayScore(score: PlayScore): number | null {
  if (typeof score === 'number' && Number.isFinite(score)) return score;
  if (!score || typeof score !== 'object') return null;
  for (const key of ['points_earned', 'score', 'points'] as const) {
    const value = score[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

export function hintedMap(ids: number[] | undefined): Record<number, boolean> {
  const next: Record<number, boolean> = {};
  for (const id of ids ?? []) next[id] = true;
  return next;
}
