import { createNote } from '@/api/endpoints/notes';
import { askTreat, buyShopItem, decideCoins, markOccurrence, requestCoins, submitGame } from '@/api/endpoints/queue';
import { ApiError, messageFor } from '@/api/errors';
import { queueAction, type QueueItem } from '@/offline/items';
import { enqueueItem, listQueue, removeQueued } from '@/offline/store';
import { assertNever } from '@/utils/assert-never';

const BACKOFF_MS = [500, 1_500, 4_000, 10_000];
const MAX_WAITS = 3;

let flushing = false;
let toast: ((title: string) => void) | null = null;

export function setQueueToast(show: (title: string) => void): void {
  toast = show;
}

export function queuedAt(): number {
  return Date.now();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function sendItem(item: QueueItem): Promise<void> {
  switch (item.kind) {
    case 'coin_request':
      await requestCoins(
        {
          key: item.id,
          id: item.id,
          child_id: item.childId,
          routine_id: item.routineId,
          day_item_id: item.dayItemId,
          on_date: item.onDate,
          help_choice: item.help,
        },
        item.id,
      );
      return;
    case 'occurrence':
      await markOccurrence({
        child_id: item.childId,
        day_item_id: item.dayItemId,
        on_date: item.onDate,
        state: item.state,
        help: item.help,
        note: item.note,
        win: item.win ?? false,
      });
      return;
    case 'note':
      await createNote({
        child_id: item.childId,
        kind: item.noteKind ?? 'win',
        body: item.body,
        skill_id: item.skillId,
        day_item_id: item.dayItemId,
        happened_on: item.happenedOn,
        visible_to_family: true,
      });
      return;
    case 'shop_buy':
      await buyShopItem({ key: item.id, id: item.id, child_id: item.childId, item_id: item.itemId }, item.id);
      return;
    case 'treat':
      await askTreat({ key: item.id, id: item.id, child_id: item.childId, reward_id: item.rewardId }, item.id);
      return;
    case 'decide':
      await decideCoins(item.requestId, { decision: item.decision, via: 'TABLET_HOLD' });
      return;
    case 'game_submit':
      await submitGame({ child_id: item.childId, answers: item.answers }, item.id);
      return;
    default:
      return assertNever(item);
  }
}

async function dropItem(item: QueueItem, error: ApiError): Promise<void> {
  if (error.code === 'idempotency_conflict' || error.code === 'not_enough_coins') {
    toast?.(messageFor(error.code, error.message));
  }
  await removeQueued(item.id);
}

export async function enqueue(item: QueueItem): Promise<void> {
  await enqueueItem(item);
  void flushQueue();
}

export async function flushQueue(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    const items = await listQueue();
    for (const item of items) {
      let backoff = 0;
      let waits = 0;
      let sending = true;
      while (sending) {
        try {
          await sendItem(item);
          await removeQueued(item.id);
          sending = false;
        } catch (error) {
          if (!(error instanceof ApiError)) return;
          const action = queueAction(error.status, error.code, error.retryAfterMs);
          switch (action.kind) {
            case 'stop':
              return;
            case 'drop':
              await dropItem(item, error);
              sending = false;
              break;
            case 'reauth':
              return;
            case 'wait': {
              if (waits >= MAX_WAITS) return;
              waits += 1;
              await sleep(Math.min(action.ms, 60_000));
              break;
            }
            case 'retry': {
              const pause = BACKOFF_MS[backoff];
              if (pause === undefined) return;
              backoff += 1;
              await sleep(pause);
              break;
            }
            default:
              return assertNever(action);
          }
        }
      }
    }
  } finally {
    flushing = false;
  }
}
