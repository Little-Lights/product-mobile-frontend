import type { ProgressRead } from '@/api/schemas';

export const STARTER_WORDS = ['cat', 'sun', 'dog', 'hat', 'cup', 'apple', 'ball', 'fish'] as const;

/** Short playable words from watched lesson titles, or the starter list. */
export function wordsFromProgress(progress: ProgressRead | null | undefined): string[] {
  const watched = (progress?.lessons ?? []).filter((lesson) => (lesson.plays ?? 0) > 0 || lesson.done);
  const words: string[] = [];
  for (const lesson of watched) {
    const title = (lesson.title ?? '').toLowerCase();
    for (const part of title.split(/[^a-z]+/)) {
      if (part.length >= 3 && part.length <= 6 && !words.includes(part)) words.push(part);
    }
  }
  return words.length > 0 ? words.slice(0, 12) : [...STARTER_WORDS];
}
