import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { unknownRecordSchema } from '@/api/schemas';

export function requestCoins(body: Record<string, unknown>, key: string, signal?: AbortSignal) {
  return apiFetch('POST', '/api/coins/requests', {
    body,
    schema: unknownRecordSchema,
    idempotencyKey: key,
    signal,
  });
}

export function markOccurrence(body: Record<string, unknown>, signal?: AbortSignal) {
  return apiFetch('POST', '/api/routine/occurrences', { body, schema: unknownRecordSchema, signal });
}

export function buyShopItem(body: Record<string, unknown>, key: string, signal?: AbortSignal) {
  return apiFetch('POST', '/api/coins/shop/buy', {
    body,
    schema: unknownRecordSchema,
    idempotencyKey: key,
    signal,
  });
}

export function askTreat(body: Record<string, unknown>, key: string, signal?: AbortSignal) {
  return apiFetch('POST', '/api/coins/treats', {
    body,
    schema: unknownRecordSchema,
    idempotencyKey: key,
    signal,
  });
}

export function decideCoins(requestId: string, body: Record<string, unknown>, signal?: AbortSignal) {
  return apiFetch('POST', `/api/coins/requests/${requestId}/decide`, { body, schema: unknownRecordSchema, signal });
}

export function submitGame(body: Record<string, unknown>, key: string, signal?: AbortSignal) {
  return apiFetch('POST', '/api/game/submit', {
    body,
    schema: unknownRecordSchema,
    idempotencyKey: key,
    signal,
  });
}

void pathId;
