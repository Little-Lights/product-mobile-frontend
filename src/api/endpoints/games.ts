import { apiFetch } from '@/api/client';
import { ApiError } from '@/api/errors';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  answerCheckSchema,
  gameHintSchema,
  gamePlaySchema,
  gameReadSchema,
  gameSubmitResultSchema,
  miniPlaySchema,
  skillStepSchema,
} from '@/api/schemas';

export type WireAnswer = {
  question_id: number;
  option_id?: number;
  text?: string;
  used_hint?: boolean;
};

export async function getGame(skillId: number, signal?: AbortSignal) {
  try {
    return await apiFetch('GET', `/api/game/skill/${pathId(skillId)}`, {
      schema: gameReadSchema,
      signal,
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status < 500) throw error;
    return { id: 0, skill_id: skillId, questions: [] };
  }
}

export function getPlay(skillId: number, childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/game/skill/${pathId(skillId)}/play`, {
    query: { child_id: childId },
    schema: gamePlaySchema,
    signal,
  });
}

export function getStep(stepId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/learning/steps/${pathId(stepId)}`, {
    schema: skillStepSchema,
    signal,
  });
}

export function getHint(questionId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/game/questions/${pathId(questionId)}/hint`, {
    schema: gameHintSchema,
    signal,
  });
}

export function recordHint(questionId: number, childId: number, signal?: AbortSignal) {
  return apiFetch('POST', `/api/game/questions/${pathId(questionId)}/hint/use`, {
    body: { child_id: childId },
    schema: gameHintSchema,
    signal,
  });
}

export function submitGame(
  input: { child_id: number; answers: WireAnswer[] },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.game.submit.path, {
    body: input,
    schema: gameSubmitResultSchema,
    signal,
  });
}

export function submitPlay(
  input: { child_id: number; skill_id: number; answers: WireAnswer[] },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/game/play/submit', {
    body: input,
    schema: gameSubmitResultSchema,
    signal,
  });
}

export function checkAnswer(
  questionId: number,
  input: { child_id: number; option_id?: number; text?: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', `/api/game/questions/${pathId(questionId)}/check`, {
    body: input,
    schema: answerCheckSchema,
    signal,
  });
}

export function submitMini(
  input: { child_id: number; game_key: string; won: boolean },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/game/mini/submit', {
    body: input,
    schema: miniPlaySchema,
    signal,
  });
}

export function grantPoint(
  input: { child_id: number; game_key: string; ref_id: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/game/mini/point', {
    body: input,
    schema: miniPlaySchema,
    signal,
  });
}

export function spendHint(
  input: { child_id: number; game_key: string; ref_id: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/game/mini/hint', {
    body: input,
    schema: miniPlaySchema,
    signal,
  });
}
