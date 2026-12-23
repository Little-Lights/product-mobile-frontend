import { z } from 'zod';

const help = z.enum(['SELF', 'LITTLE', 'TOGETHER']);

export const queueItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('coin_request'),
    id: z.string(),
    childId: z.number().int(),
    routineId: z.number().int().optional(),
    dayItemId: z.number().int().optional(),
    onDate: z.string(),
    help,
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('occurrence'),
    id: z.string(),
    childId: z.number().int(),
    dayItemId: z.number().int(),
    onDate: z.string(),
    state: z.enum(['DONE', 'SKIPPED']),
    help: z.enum(['HIMSELF', 'LITTLE_HELP', 'TOGETHER', 'NOT_TODAY']).optional(),
    note: z.string().optional(),
    win: z.boolean().optional(),
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('note'),
    id: z.string(),
    childId: z.number().int(),
    dayItemId: z.number().int().optional(),
    skillId: z.number().int().optional(),
    noteKind: z.enum(['note', 'win']).optional(),
    body: z.string(),
    happenedOn: z.string(),
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('shop_buy'),
    id: z.string(),
    childId: z.number().int(),
    itemId: z.string(),
    cost: z.number().int().min(0),
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('treat'),
    id: z.string(),
    childId: z.number().int(),
    rewardId: z.number().int(),
    cost: z.number().int().min(0),
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('decide'),
    id: z.string(),
    requestId: z.string(),
    decision: z.enum(['APPROVED', 'NOT_YET']),
    createdAt: z.number(),
  }),
  z.object({
    kind: z.literal('game_submit'),
    id: z.string(),
    childId: z.number().int(),
    skillId: z.number().int(),
    answers: z.array(z.unknown()),
    createdAt: z.number(),
  }),
]);

export type QueueItem = z.infer<typeof queueItemSchema>;
export type QueueKind = QueueItem['kind'];

export type QueueAction =
  | { kind: 'drop' }
  | { kind: 'reauth' }
  | { kind: 'wait'; ms: number }
  | { kind: 'retry' }
  | { kind: 'stop' };

export function queueAction(status: number, code: string, retryAfterMs?: number): QueueAction {
  if (code === 'session_revoked') return { kind: 'stop' };
  switch (status) {
    case 400:
    case 404:
    case 409:
    case 422:
      return { kind: 'drop' };
    case 401:
    case 403:
      return { kind: 'reauth' };
    case 429:
      return { kind: 'wait', ms: retryAfterMs ?? 5_000 };
    default:
      return { kind: 'retry' };
  }
}
