import { hasRealPicture } from '@/features/games/lib/word-art';

export type GamePack = {
  id?: number;
  kind: string;
  slug: string;
  title: string;
  parent_description?: string;
  scope?: string;
  payload: {
    words?: string[];
    clues?: Record<string, string[]>;
    family?: string;
    theme?: string;
    rules?: Record<string, unknown>;
  };
};

let livePacks: GamePack[] = [];

export function rememberGamePacks(packs: GamePack[] | undefined): void {
  livePacks = Array.isArray(packs) ? packs : [];
}

export function gamePacks(): GamePack[] {
  return livePacks;
}

function pictured(words: string[] | undefined): string[] {
  return (words ?? []).map((word) => word.toLowerCase()).filter((word) => hasRealPicture(word));
}

export function packWords(kind = 'words'): string[] {
  const words: string[] = [];
  for (const pack of livePacks) {
    if (pack.kind !== kind) continue;
    for (const word of pictured(pack.payload.words)) {
      if (!words.includes(word)) words.push(word);
    }
  }
  return words;
}

export function packGuessRows(): { answer: string; category: 'animal' | 'fruit' | 'vehicle' | 'home'; clues: [string, string, string] }[] {
  const rows: { answer: string; category: 'animal' | 'fruit' | 'vehicle' | 'home'; clues: [string, string, string] }[] = [];
  for (const pack of livePacks) {
    if (pack.kind !== 'words') continue;
    for (const word of pictured(pack.payload.words)) {
      const clues = pack.payload.clues?.[word] ?? [];
      if (clues.length < 3) continue;
      if (rows.some((row) => row.answer === word)) continue;
      rows.push({
        answer: word,
        category: 'home',
        clues: [clues[0] ?? '', clues[1] ?? '', clues[2] ?? ''],
      });
    }
  }
  return rows;
}

export function packRhymeFamilies(): Record<string, string[]> {
  const families: Record<string, string[]> = {};
  for (const pack of livePacks) {
    if (pack.kind !== 'rhyme_family') continue;
    const family = (pack.payload.family ?? '').toLowerCase();
    const words = pictured(pack.payload.words).filter((word) => family && word.endsWith(family));
    if (family && words.length >= 3) families[family] = words;
  }
  return families;
}

export function packMemoryThemes(): { name: string; words: string[] }[] {
  return livePacks
    .filter((pack) => pack.kind === 'theme')
    .map((pack) => ({
      name: pack.payload.theme || pack.title,
      words: pictured(pack.payload.words),
    }))
    .filter((theme) => theme.words.length >= 8);
}
