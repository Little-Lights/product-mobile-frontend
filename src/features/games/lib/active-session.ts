import type { StartedSession } from '@/features/games/lib/play-sync';

/** One play session at a time, shared by the Apple Path map and the game frame. */
let active: StartedSession | null = null;

export function rememberPlaySession(session: StartedSession | null): void {
  active = session;
}

export function currentPlaySession(): StartedSession | null {
  return active;
}
