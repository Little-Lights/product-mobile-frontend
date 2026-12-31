import { ApiError } from '@/api/errors';
import {
  endPlaySession,
  sendPlaySessionEvents,
  startPlaySession,
  type PlaySessionEndReason,
  type PlaySessionEvent,
} from '@/api/endpoints/games-catalog';
import type { GamesStarsToday, PlaySessionEnd, PlaySessionEventsResult, PlaySessionMode } from '@/api/schemas';
import { deviceTimeZone } from '@/features/games/lib/device-tz';
import { DAILY_STAR_CAP, readLocalStars, writeLocalStars } from '@/features/games/lib/local-stars';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

/**
 * Play sessions, answers and stars for the shared game frame.
 *
 * TEMPORARY: while the Games backend is not built, its endpoints answer 404.
 * Then the session lives on this phone: answers are kept here and stars are
 * counted here with the same rules as the server (+1 per right answer, +5 when
 * a round of 8 answered questions is done, at most 300 game stars a day).
 * Answers that could not be sent are queued on the phone and sent later.
 * Stars are the child's one balance (the old coins).
 */

export const ROUND_SIZE = 8;

/** Extra stars for finishing a Count with Pip stop. Still respects the daily cap. */
export async function awardBonusStars(childId: number, amount: number): Promise<{ awarded: number; earned: number; balance: number }> {
  const stars = await readLocalStars(childId);
  const awarded = Math.min(Math.max(0, amount), Math.max(0, DAILY_STAR_CAP - stars.earned));
  stars.earned += awarded;
  stars.balance += awarded;
  await writeLocalStars(childId, stars);
  return { awarded, earned: stars.earned, balance: stars.balance };
}

export function newClientId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

type PendingBatch = {
  sessionId: string;
  childId: number;
  events: PlaySessionEvent[];
};

type PendingEnd = {
  sessionId: string;
  end_reason: PlaySessionEndReason;
  ended_at: string;
};

const PENDING_KEY = 'll.games.pendingEvents';
const PENDING_END_KEY = 'll.games.pendingEnds';


function isMissingBackend(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 405);
}

function isOffline(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'offline' || error.status === 0);
}

export function isGameNotLive(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.code === 'game_not_live';
}

export function isSessionEnded(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.code === 'session_ended';
}

export type StartedSession = { sessionId: string; local: boolean; ended?: boolean };

const endedSessions = new Set<string>();

function markSessionEnded(session: StartedSession): void {
  session.ended = true;
  endedSessions.add(session.sessionId);
}

function sessionIsEnded(session: StartedSession): boolean {
  return session.ended === true || endedSessions.has(session.sessionId);
}

/** A session that lives only on this phone. Used when a game is not live on the server. */
export function beginLocalPlaySession(): StartedSession {
  return { sessionId: `local-${newClientId()}`, local: true };
}

export async function beginPlaySession(
  childId: number,
  gameSlug: string,
  options?: { mode?: PlaySessionMode; plannedMinutes?: number | null; lessonId?: number },
): Promise<StartedSession> {
  try {
    const lessonId = options?.lessonId;
    const started = await startPlaySession({
      child_id: childId,
      ...(lessonId ? { lesson_id: lessonId } : { game_slug: gameSlug }),
      mode: options?.mode ?? 'together',
      planned_minutes: options?.plannedMinutes ?? null,
      tz: deviceTimeZone(),
    });
    return { sessionId: started.session_id, local: false };
  } catch (error) {
    if (isMissingBackend(error) || isOffline(error)) return { sessionId: `local-${newClientId()}`, local: true };
    throw error;
  }
}

export type AnswerOutcome = {
  starsAwarded: number;
  roundBonus: number;
  starsToday: GamesStarsToday;
  savedForLater: boolean;
  progress?: PlaySessionEventsResult['progress'];
  levelChanged?: PlaySessionEventsResult['level_changed'];
  stopOpened?: PlaySessionEventsResult['stop_opened'];
};

/** Wall clock for play sessions. Kept out of render so the frame stays pure. */
export function playNow(): number {
  return Date.now();
}

/** Count one answer on this phone with the server's star rules. */
async function countLocally(
  childId: number,
  sessionId: string,
  correct: boolean,
  options?: { awardStars?: boolean; countRound?: boolean; roundSize?: number },
): Promise<AnswerOutcome> {
  const stars = await readLocalStars(childId);
  const room = () => Math.max(0, DAILY_STAR_CAP - stars.earned);
  let answerStars = 0;
  let roundBonus = 0;
  const awardStars = options?.awardStars !== false;
  const countRound = options?.countRound !== false;
  const roundSize = Math.max(1, options?.roundSize ?? ROUND_SIZE);
  if (correct && awardStars) {
    answerStars = Math.min(1, room());
    stars.earned += answerStars;
    stars.balance += answerStars;
  }
  if (countRound) {
    const answered = (stars.rounds[sessionId] ?? 0) + 1;
    stars.rounds[sessionId] = answered;
    if (answered % roundSize === 0) {
      roundBonus = awardStars ? Math.min(5, room()) : 0;
      stars.earned += roundBonus;
      stars.balance += roundBonus;
    }
  }
  await writeLocalStars(childId, stars);
  return {
    starsAwarded: answerStars + roundBonus,
    roundBonus,
    starsToday: { earned: stars.earned, cap: DAILY_STAR_CAP, balance: stars.balance },
    savedForLater: false,
  };
}

async function readPending(): Promise<PendingBatch[]> {
  return (await readDeviceJson<PendingBatch[]>(PENDING_KEY)) ?? [];
}

async function queueEvents(batch: PendingBatch): Promise<void> {
  const pending = await readPending();
  const same = pending.find((row) => row.sessionId === batch.sessionId);
  if (same) same.events.push(...batch.events);
  else pending.push(batch);
  await writeDeviceJson(PENDING_KEY, pending);
}

/** Send answers that were saved while offline. Safe to call often. */
export async function flushPendingGameEvents(): Promise<void> {
  const pending = await readPending();
  const left: PendingBatch[] = [];
  for (const batch of pending) {
    if (batch.sessionId.startsWith('local-')) {
      left.push(batch);
      continue;
    }
    try {
      await sendPlaySessionEvents(batch.sessionId, batch.events);
    } catch (error) {
      if (isMissingBackend(error) || isSessionEnded(error)) {
        if (isSessionEnded(error)) endedSessions.add(batch.sessionId);
        continue;
      }
      left.push(batch);
    }
  }
  await writeDeviceJson(PENDING_KEY, left);

  const ends = (await readDeviceJson<PendingEnd[]>(PENDING_END_KEY)) ?? [];
  const endsLeft: PendingEnd[] = [];
  for (const end of ends) {
    try {
      await endPlaySession(end.sessionId, { end_reason: end.end_reason, ended_at: end.ended_at });
    } catch (error) {
      if (isMissingBackend(error) || isSessionEnded(error)) continue;
      endsLeft.push(end);
    }
  }
  await writeDeviceJson(PENDING_END_KEY, endsLeft);
}

async function starsSnapshot(childId: number): Promise<GamesStarsToday> {
  const stars = await readLocalStars(childId);
  return { earned: stars.earned, cap: DAILY_STAR_CAP, balance: stars.balance };
}

export async function recordAnswer(
  session: StartedSession,
  childId: number,
  event: PlaySessionEvent,
  options?: { awardStars?: boolean; countRound?: boolean; roundSize?: number },
): Promise<AnswerOutcome> {
  if (sessionIsEnded(session)) {
    return {
      starsAwarded: 0,
      roundBonus: 0,
      starsToday: await starsSnapshot(childId),
      savedForLater: false,
    };
  }
  if (session.local) {
    const outcome = await countLocally(childId, session.sessionId, event.correct, options);
    return { ...outcome, savedForLater: session.sessionId.startsWith('local-') };
  }
  try {
    await flushPendingGameEvents();
    if (sessionIsEnded(session)) {
      return {
        starsAwarded: 0,
        roundBonus: 0,
        starsToday: await starsSnapshot(childId),
        savedForLater: false,
      };
    }
    const result = await sendPlaySessionEvents(session.sessionId, [event]);
    const local = await countLocally(childId, session.sessionId, event.correct, options);
    // Keep the phone's copy in step with the server balance.
    const stars = await readLocalStars(childId);
    await writeLocalStars(childId, { ...stars, earned: result.stars_today.earned, balance: result.stars_today.balance });
    return {
      starsAwarded: result.stars_awarded,
      roundBonus: local.roundBonus,
      starsToday: result.stars_today,
      savedForLater: false,
      progress: result.progress,
      levelChanged: result.level_changed,
      stopOpened: result.stop_opened,
    };
  } catch (error) {
    if (isSessionEnded(error)) {
      markSessionEnded(session);
      return {
        starsAwarded: 0,
        roundBonus: 0,
        starsToday: await starsSnapshot(childId),
        savedForLater: false,
      };
    }
    if (isMissingBackend(error)) {
      return countLocally(childId, session.sessionId, event.correct, options);
    }
    if (isOffline(error)) {
      await queueEvents({ sessionId: session.sessionId, childId, events: [event] });
      const outcome = await countLocally(childId, session.sessionId, event.correct, options);
      return { ...outcome, savedForLater: true };
    }
    throw error;
  }
}

/**
 * End a play session. Returns the server summary, or null when the session
 * lives on this phone or the server could not be reached (the end is then
 * saved and sent later).
 */
export async function finishPlaySession(
  session: StartedSession,
  end_reason: PlaySessionEndReason,
): Promise<PlaySessionEnd | null> {
  if (session.local) return null;
  const ended_at = new Date().toISOString();
  try {
    await flushPendingGameEvents();
    if (sessionIsEnded(session)) return null;
    return await endPlaySession(session.sessionId, { end_reason, ended_at });
  } catch (error) {
    if (isSessionEnded(error)) {
      markSessionEnded(session);
      return null;
    }
    if (isOffline(error)) {
      const ends = (await readDeviceJson<PendingEnd[]>(PENDING_END_KEY)) ?? [];
      ends.push({ sessionId: session.sessionId, end_reason, ended_at });
      await writeDeviceJson(PENDING_END_KEY, ends);
    }
    return null;
  }
}
