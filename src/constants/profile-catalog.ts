/** Fixed option lists from the onboarding designs. Names of children come from the API. */

export const storyGroups = {
  'Diagnosed, or being looked at': [
    'Autism',
    'ADHD',
    'Speech and language delay',
    'Down syndrome',
    'Cerebral palsy',
    'Global developmental delay',
    'Dyspraxia',
  ],
  'Day to day': ['Sensory needs', 'Anxiety', 'Sleep', 'Fussy eating', 'Meltdowns'],
} as const;

export const storySynonyms: Record<string, string[]> = {
  Autism: ['asd'],
  ADHD: ['add'],
  'Down syndrome': ['trisomy 21'],
  'Cerebral palsy': ['cp'],
  'Global developmental delay': ['gdd'],
  Dyspraxia: ['dcd'],
  'Sensory needs': ['spd'],
};

export const loveTiles = [
  ['l-dino', 'Dinosaurs'],
  ['l-train', 'Trains'],
  ['l-cars', 'Cars'],
  ['l-space', 'Space'],
  ['l-animals', 'Animals'],
  ['l-music', 'Music'],
  ['l-water', 'Water play'],
  ['l-bubbles', 'Bubbles'],
  ['l-puzzles', 'Puzzles'],
  ['l-blocks', 'Building blocks'],
  ['l-drawing', 'Drawing'],
  ['l-stories', 'Stories'],
  ['l-dancing', 'Dancing'],
  ['l-outdoors', 'Outdoors'],
  ['l-swings', 'Swings'],
  ['l-cooking', 'Cooking'],
  ['l-sensory', 'Sensory toys'],
  ['l-videos', 'Videos'],
] as const;

export const strengths = ['Great memory', 'Puzzles', 'Counting', 'Kind to animals', 'Singing'] as const;

export const talkOptions = [
  ['m-sentences', 'In sentences', 'Full sentences, most of the time'],
  ['m-words', 'A few words', 'Single words or short phrases'],
  ['m-signs', 'Signs or gestures', 'Pointing, leading you, Makaton'],
  ['m-pictures', 'Pictures or symbols', 'Picture cards or a visual schedule'],
  ['m-aac', 'A talker or AAC app', 'Like Proloquo2Go or TD Snap'],
  ['m-else', 'Something else', 'Tell us in your own words'],
] as const;

const talkShort: Record<string, string> = {
  'In sentences': 'sentences',
  'A few words': 'A few words',
  'Signs or gestures': 'signs',
  'Pictures or symbols': 'pictures',
  'A talker or AAC app': 'a talker',
};

export const WEEK = [
  { api: 'Mon', letter: 'M', name: 'Monday' },
  { api: 'Tue', letter: 'T', name: 'Tuesday' },
  { api: 'Wed', letter: 'W', name: 'Wednesday' },
  { api: 'Thu', letter: 'T', name: 'Thursday' },
  { api: 'Fri', letter: 'F', name: 'Friday' },
  { api: 'Sat', letter: 'S', name: 'Saturday' },
  { api: 'Sun', letter: 'S', name: 'Sunday' },
] as const;

export const ALL_DAYS = WEEK.map((day) => day.api);

/**
 * Design labels are Morning, After school, and Evening.
 * The API stores MORNING, AFTER_DINNER, and BEDTIME. There is no after-school value,
 * so "After school" is saved as AFTER_DINNER.
 */
export const TIMES = [
  { id: 'MORNING', label: 'Morning' },
  { id: 'AFTER_DINNER', label: 'After school' },
  { id: 'BEDTIME', label: 'Evening' },
] as const;

export type TimeId = (typeof TIMES)[number]['id'];

export const PICK_MAX = 30;
export const PICK_LENGTH = 60;

export type ChildWords = {
  subject: string;
  possessive: string;
  cap: string;
  be: 'is' | 'are';
};

export function wordsFor(pronouns: string | null | undefined, name: string): ChildWords {
  const code = (pronouns ?? '').trim().toUpperCase();
  if (code === 'SHE' || code === 'SHE / HER') return { subject: 'she', possessive: 'her', cap: 'Her', be: 'is' };
  if (code === 'THEY' || code === 'THEY / THEM') return { subject: 'they', possessive: 'their', cap: 'Their', be: 'are' };
  if (code === 'HE' || code === 'HE / HIM') return { subject: 'he', possessive: 'his', cap: 'His', be: 'is' };
  const who = name || 'your child';
  if (who === 'your child') return { subject: 'they', possessive: 'their', cap: 'Their', be: 'are' };
  return { subject: who, possessive: `${who}'s`, cap: `${who}'s`, be: 'is' };
}

export function selfWord(pronouns: string | null | undefined, name: string): string {
  const subject = wordsFor(pronouns, name).subject;
  if (subject === 'he') return 'himself';
  if (subject === 'she') return 'herself';
  return 'themselves';
}

export function objectWord(pronouns: string | null | undefined, name: string): string {
  const subject = wordsFor(pronouns, name).subject;
  if (subject === 'he') return 'him';
  if (subject === 'she') return 'her';
  if (subject === 'they') return 'them';
  return name || 'them';
}

export function ownPhrase(pronouns: string | null | undefined, name: string): string {
  return `${wordsFor(pronouns, name).possessive} own`;
}

export function storyCatalog(): string[] {
  return [...storyGroups['Diagnosed, or being looked at'], ...storyGroups['Day to day']];
}

export function storyMatches(item: string, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (item.toLowerCase().includes(needle)) return true;
  return (storySynonyms[item] ?? []).some((alias) => alias.includes(needle) || needle.includes(alias));
}

export function exactStoryMatch(catalog: string[], typed: string) {
  const needle = typed.trim().toLowerCase();
  if (!needle) return undefined;
  return (
    catalog.find((item) => item.toLowerCase() === needle) ??
    catalog.find((item) => (storySynonyms[item] ?? []).some((alias) => alias.toLowerCase() === needle))
  );
}

export function listLine(items: string[]) {
  const shown = items.slice(0, 4).map((item, index) => (index === 0 ? item : lowerFirst(item)));
  const extra = items.length - shown.length;
  return extra > 0 ? `${shown.join(', ')} +${extra} more` : shown.join(', ');
}

function lowerFirst(value: string) {
  if (!value) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

export function talkSummary(items: string[], note: string | null | undefined) {
  const lines: string[] = [];
  for (const item of items) {
    if (item === 'Something else') {
      const text = note?.trim() ?? '';
      if (text) lines.push(text.length > 24 ? `${text.slice(0, 22)}…` : text);
      else lines.push('something else');
      continue;
    }
    lines.push(talkShort[item] ?? item);
  }
  return lines;
}

export function timePhrase(id: TimeId) {
  if (id === 'MORNING') return 'in the morning';
  if (id === 'BEDTIME') return 'in the evening';
  return 'after school';
}

export function scheduleTitle(days: readonly string[], time: TimeId) {
  const phrase = timePhrase(time);
  if (days.length >= WEEK.length) return `Every day, ${phrase}`;
  const names = WEEK.filter((day) => days.includes(day.api)).map((day) => day.api);
  if (names.length === 0) return phrase.charAt(0).toUpperCase() + phrase.slice(1);
  return `${names.join(', ')}, ${phrase}`;
}

export function gamesLine(count: number | null | undefined) {
  if (count == null) return '';
  if (count === 1) return '1 game';
  return `${count} games`;
}

export function uniqueLabels(items: string[], max = PICK_MAX) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const label = item.trim().slice(0, PICK_LENGTH);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= max) break;
  }
  return out;
}
