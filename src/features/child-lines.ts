import { wordsFor, type ChildWords } from '@/features/onboarding/profile-catalog';

export function linesFor(pronouns: string | null | undefined, name: string): ChildWords {
  return wordsFor(pronouns, name);
}

export function treatsLine(words: ChildWords): string {
  if (words.subject === 'he' || words.subject === 'she' || words.subject === 'they') {
    return `Real treats ${words.subject} can save ${words.possessive} coins for.`;
  }
  return `Real treats ${words.subject} can save coins for.`;
}

export function pictureLine(words: ChildWords): string {
  if (words.subject === 'he') return "Picture he'll see";
  if (words.subject === 'she') return "Picture she'll see";
  if (words.subject === 'they') return "Picture they'll see";
  return `Picture ${words.subject} will see`;
}

export function holdLine(words: ChildWords): string {
  return `3-second hold on ${words.possessive} tablet`;
}

export function chooses(words: ChildWords): string {
  return words.subject === 'they' ? 'choose' : 'chooses';
}
