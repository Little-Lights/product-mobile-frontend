import * as Speech from 'expo-speech';

type SpeakHandlers = {
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: () => void;
  /** Always speak even when automatic read-aloud is turned off (e.g. explicit speaker tap). */
  force?: boolean;
};

let chosenVoice: string | null | undefined;
let loading: Promise<void> | null = null;
let speakGen = 0;
let autoReadAloud = true;

export function setAutoReadAloud(enabled: boolean) {
  autoReadAloud = enabled;
  if (!enabled) {
    stopSpeaking();
  }
}

export function isAutoReadAloud(): boolean {
  return autoReadAloud;
}

function voiceScore(voice: Speech.Voice): number {
  const language = voice.language.replace('_', '-').toLowerCase();
  const label = `${voice.name} ${voice.identifier}`.toLowerCase();
  let score = 0;
  if (language.startsWith('en')) score += 50;
  if (language.startsWith('en-us') || language.startsWith('en-gb') || language.startsWith('en-in')) score += 12;
  if (voice.quality === Speech.VoiceQuality.Enhanced) score += 40;
  if (/(neural|enhanced|premium|studio|wavenet|natural)/.test(label)) score += 28;
  if (label.includes('network')) score += 16;
  if (/(samantha|ava|allison|susan|karen|moira|sfg|female)/.test(label)) score += 8;
  if (/(compact|eloquence|robot)/.test(label)) score -= 24;
  return score;
}

function pickVoice(voices: Speech.Voice[]): Speech.Voice | null {
  const ranked = [...voices].sort((a, b) => voiceScore(b) - voiceScore(a));
  const best = ranked[0];
  if (!best || voiceScore(best) < 50) return null;
  return best;
}

async function ensureVoice(): Promise<void> {
  if (chosenVoice !== undefined) return;
  if (!loading) {
    loading = Speech.getAvailableVoicesAsync()
      .then((voices) => {
        chosenVoice = pickVoice(voices)?.identifier ?? null;
      })
      .catch(() => {
        chosenVoice = null;
      });
  }
  await loading;
}

void ensureVoice();

export function speak(text: string, handlers?: SpeakHandlers) {
  const line = text.trim();
  if (!line) return;
  if (!handlers?.force && !autoReadAloud) {
    handlers?.onDone?.();
    return;
  }
  const gen = ++speakGen;
  try {
    Speech.stop();
  } catch {
    // Speech can be missing on a device. The game still plays.
  }
  void ensureVoice()
    .then(() => {
      if (gen !== speakGen) return;
      Speech.speak(line, {
        language: 'en-US',
        voice: chosenVoice ?? undefined,
        rate: 0.9,
        pitch: 1.0,
        onStart: handlers?.onStart,
        onDone: handlers?.onDone,
        onStopped: handlers?.onStopped,
        onError: handlers?.onError,
      });
    })
    .catch(() => {
      handlers?.onError?.();
    });
}

export function stopSpeaking() {
  speakGen += 1;
  try {
    Speech.stop();
  } catch {
    // Nothing is playing.
  }
}
