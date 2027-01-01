import { speak as read, stopSpeaking } from '@/shared/speech';

export { stopSpeaking };

// Spoken games are opt-in. A deliberate speaker tap always works.
let narration = false;

export function setNarration(enabled: boolean) {
  narration = enabled;
  if (!enabled) stopSpeaking();
}

export function speak(line: string, options?: { force?: boolean }) {
  if (narration || options?.force) read(line, options);
}
