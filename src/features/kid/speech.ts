import * as Speech from 'expo-speech';

export function speak(text: string) {
  const line = text.trim();
  if (!line) return;
  try {
    Speech.stop();
    Speech.speak(line, { language: 'en-US', rate: 0.92 });
  } catch {
    // Speech can be missing on a device. The game still plays.
  }
}

export function stopSpeaking() {
  try {
    Speech.stop();
  } catch {
    // Nothing is playing.
  }
}
