import { packRhymeFamilies } from '@/features/games/lib/game-packs';
import { hasRealPicture } from '@/features/games/lib/word-art';

/**
 * Rhyme families with at least three words that each have a real painted picture.
 */
export const RHYME_FAMILIES: Record<string, readonly string[]> = {
  at: ['cat', 'hat', 'bat', 'mat'],
  og: ['dog', 'frog', 'log'],
  en: ['hen', 'pen', 'ten'],
  ox: ['fox', 'box', 'ox'],
  un: ['sun', 'bun', 'run'],
  ee: ['bee', 'tree', 'key'],
  ake: ['cake', 'snake', 'rake'],
  ar: ['car', 'star', 'jar'],
};

/** Same starting letter, different ending — L3 listening traps. Every trap has a real picture. */
export const SAME_START_TRAPS: Record<string, readonly string[]> = {
  cat: ['cup', 'cow', 'car', 'cake'],
  hat: ['hen'],
  bat: ['bee', 'bun', 'box', 'boat', 'book', 'ball', 'bear', 'bird', 'bike', 'banana'],
  mat: ['milk'],
  dog: ['duck'],
  frog: ['fox', 'fish', 'flower'],
  log: ['leaf'],
  hen: ['hat'],
  pen: ['pear', 'peas'],
  ten: ['train', 'tree'],
  fox: ['frog', 'fish', 'flower'],
  box: ['bee', 'bun', 'boat', 'book', 'ball', 'bear', 'bird', 'bike', 'banana', 'bat'],
  ox: ['orange'],
  sun: ['snake', 'star'],
  bun: ['bee', 'box', 'boat', 'book', 'ball', 'bear', 'bird', 'bike', 'banana', 'bat'],
  run: ['rain', 'rake'],
  bee: ['bun', 'box', 'boat', 'book', 'ball', 'bear', 'bird', 'bike', 'banana', 'bat'],
  tree: ['train', 'ten'],
  key: ['kite'],
  cake: ['cat', 'cup', 'cow', 'car'],
  snake: ['sun', 'star'],
  rake: ['rain', 'run'],
  car: ['cat', 'cup', 'cow', 'cake'],
  star: ['sun', 'snake'],
  jar: ['jam'],
};

const WORD_FAMILY = new Map<string, string>();
for (const [family, words] of Object.entries(RHYME_FAMILIES)) {
  if (words.length < 3) {
    throw new Error(`Rhyme family ${family} needs at least 3 words`);
  }
  for (const word of words) {
    if (!hasRealPicture(word)) {
      throw new Error(`Rhyme word ${word} has no real picture`);
    }
    WORD_FAMILY.set(word, family);
  }
}

export function liveRhymeFamilies(): Record<string, readonly string[]> {
  return { ...RHYME_FAMILIES, ...packRhymeFamilies() };
}

export function rhymeFamilyOf(word: string): string | null {
  const seeded = WORD_FAMILY.get(word);
  if (seeded) return seeded;
  for (const [family, words] of Object.entries(packRhymeFamilies())) {
    if (words.includes(word)) return family;
  }
  return null;
}

export function allRhymeWords(): string[] {
  return [...new Set([...WORD_FAMILY.keys(), ...Object.values(packRhymeFamilies()).flat()])];
}

export function picturedTraps(cue: string): string[] {
  return (SAME_START_TRAPS[cue] ?? []).filter((word) => word !== cue && hasRealPicture(word) && rhymeFamilyOf(word) !== rhymeFamilyOf(cue));
}
