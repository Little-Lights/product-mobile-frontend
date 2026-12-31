import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import {
  approveAllResultSchema,
  cheerSchema,
  coinRequestListSchema,
  decideResultSchema,
  jarReadSchema,
  prefsSchema,
  rewardDeleteSchema,
  rewardListSchema,
  rewardSchema,
  treatListSchema,
  treatSchema,
} from '@/api/schemas';

export function listCoinRequests(childId: number, status: 'PENDING' | 'APPROVED' | 'NOT_YET' | undefined, signal?: AbortSignal) {
  return apiFetch('GET', `/api/coins/children/${pathId(childId)}/requests`, {
    query: status ? { status_filter: status } : undefined,
    schema: coinRequestListSchema,
    signal,
  });
}

export function createCoinRequest(
  body: {
    id: string;
    child_id: number;
    routine_id?: number;
    day_item_id?: number;
    on_date: string;
    help_choice: 'SELF' | 'LITTLE' | 'TOGETHER';
  },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/coins/requests', {
    body,
    schema: decideResultSchema,
    idempotencyKey: body.id,
    signal,
  });
}

export function decideCoinRequest(
  requestId: string,
  body: {
    child_id: number;
    decision: 'APPROVED' | 'NOT_YET';
    via: 'PHONE' | 'TABLET_HOLD';
    help_choice?: 'SELF' | 'LITTLE' | 'TOGETHER';
  },
  signal?: AbortSignal,
) {
  return apiFetch('POST', `/api/coins/requests/${encodeURIComponent(requestId)}/decide`, {
    body,
    schema: decideResultSchema,
    signal,
  });
}

export function approveAllCoins(childId: number, ids: string[], signal?: AbortSignal) {
  return apiFetch('POST', '/api/coins/requests/approve-all', {
    body: { child_id: childId, ids },
    schema: approveAllResultSchema,
    signal,
  });
}

export function listRewards(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/coins/children/${pathId(childId)}/rewards`, {
    schema: rewardListSchema,
    signal,
  });
}

export function createReward(
  body: { child_id: number; name: string; pic: string; cost: number; giver_label: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', '/api/coins/rewards', {
    body,
    schema: rewardSchema,
    signal,
  });
}

export function patchReward(
  rewardId: number,
  changes: { name?: string; pic?: string; cost?: number; giver_label?: string; active?: boolean },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `/api/coins/rewards/${pathId(rewardId)}`, {
    body: changes,
    schema: rewardSchema,
    signal,
  });
}

export function deleteReward(rewardId: number, signal?: AbortSignal) {
  return apiFetch('DELETE', `/api/coins/rewards/${pathId(rewardId)}`, {
    schema: rewardDeleteSchema,
    signal,
  });
}

export function readJar(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `/api/coins/children/${pathId(childId)}/jar`, {
    schema: jarReadSchema,
    signal,
  });
}

export function patchCoinPrefs(
  childId: number,
  changes: { auto_approve?: boolean; goal_reward_id?: number; wear?: string },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `/api/coins/children/${pathId(childId)}/prefs`, {
    body: changes,
    schema: prefsSchema,
    signal,
  });
}

export function listTreats(childId: number, status: 'ASKED' | 'DONE' | undefined, signal?: AbortSignal) {
  return apiFetch('GET', `/api/coins/children/${pathId(childId)}/treats`, {
    query: status ? { status_filter: status } : undefined,
    schema: treatListSchema,
    signal,
  });
}

export function finishTreat(treatId: string, signal?: AbortSignal) {
  return apiFetch('POST', `/api/coins/treats/${encodeURIComponent(treatId)}/done`, {
    schema: treatSchema,
    signal,
  });
}

export function sendCheer(childId: number, text: string, signal?: AbortSignal) {
  const form = new FormData();
  form.append('child_id', String(childId));
  form.append('text', text);
  return apiFetch('POST', '/api/cheers', { form, schema: cheerSchema, signal });
}
