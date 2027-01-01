import { loveTiles, wordsFor } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';

export const PRONOUNS = ['He / him', 'She / her', 'They / them', 'Prefer not to say'] as const;

const LOVE_ORDER = [
  'Trains',
  'Music',
  'Water play',
  'Dinosaurs',
  'Cars',
  'Bubbles',
  'Drawing',
  'Swings',
  'Animals',
  'Blocks',
  'Stories',
  'Dancing',
] as const;

export const LOVE_ART: Record<string, number> = {
  Dinosaurs: require('../../../../assets/optimized/onboarding/l-dino.webp'),
  Trains: require('../../../../assets/optimized/onboarding/l-train.webp'),
  Cars: require('../../../../assets/optimized/onboarding/l-cars.webp'),
  Space: require('../../../../assets/optimized/onboarding/l-space.webp'),
  Animals: require('../../../../assets/optimized/onboarding/l-animals.webp'),
  Music: require('../../../../assets/optimized/onboarding/l-music.webp'),
  'Water play': require('../../../../assets/optimized/onboarding/l-water.webp'),
  Bubbles: require('../../../../assets/optimized/onboarding/l-bubbles.webp'),
  Puzzles: require('../../../../assets/optimized/onboarding/l-puzzles.webp'),
  'Building blocks': require('../../../../assets/optimized/onboarding/l-blocks.webp'),
  Blocks: require('../../../../assets/optimized/onboarding/l-blocks.webp'),
  Drawing: require('../../../../assets/optimized/onboarding/l-drawing.webp'),
  Stories: require('../../../../assets/optimized/onboarding/l-stories.webp'),
  Dancing: require('../../../../assets/optimized/onboarding/l-dancing.webp'),
  Outdoors: require('../../../../assets/optimized/onboarding/l-outdoors.webp'),
  Swings: require('../../../../assets/optimized/onboarding/l-swings.webp'),
  Cooking: require('../../../../assets/optimized/onboarding/l-cooking.webp'),
  'Sensory toys': require('../../../../assets/optimized/onboarding/l-sensory.webp'),
  Videos: require('../../../../assets/optimized/onboarding/l-videos.webp'),
};

export const TALK_ART: Record<string, number> = {
  'In sentences': require('../../../../assets/optimized/onboarding/m-sentences.webp'),
  'A few words': require('../../../../assets/optimized/onboarding/m-words.webp'),
  'Signs or gestures': require('../../../../assets/optimized/onboarding/m-signs.webp'),
  'Pictures or symbols': require('../../../../assets/optimized/onboarding/m-pictures.webp'),
  Pictures: require('../../../../assets/optimized/onboarding/m-pictures.webp'),
  'A talker or AAC app': require('../../../../assets/optimized/onboarding/m-aac.webp'),
  'Something else': require('../../../../assets/optimized/onboarding/m-else.webp'),
};

export function loveChoices(): string[] {
  const catalog = loveTiles.map((row) => row[1]);
  const rest = catalog.filter((label) => !(LOVE_ORDER as readonly string[]).includes(label));
  return [...LOVE_ORDER, ...rest];
}

export function pronounLabel(value: string | null | undefined): string {
  const code = (value ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (code === 'HE' || code === 'HE/HIM' || code === 'HE / HIM') return 'He / him';
  if (code === 'SHE' || code === 'SHE/HER' || code === 'SHE / HER') return 'She / her';
  if (code === 'THEY' || code === 'THEY/THEM' || code === 'THEY / THEM') return 'They / them';
  if (code === 'UNSAID' || code === 'PREFER NOT TO SAY') return 'Prefer not to say';
  return (value ?? '').trim();
}

export function pronounCode(label: string): string | null {
  switch (label) {
    case 'He / him':
      return 'HE';
    case 'She / her':
      return 'SHE';
    case 'They / them':
      return 'THEY';
    case 'Prefer not to say':
      return 'UNSAID';
    default:
      return label.trim() ? label.trim().slice(0, 40) : null;
  }
}

export function ageYears(born: Date, now = new Date()) {
  let years = now.getFullYear() - born.getFullYear();
  const before =
    now.getMonth() < born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (before) years -= 1;
  return Math.max(0, years);
}

export function formatBirthday(date: Date) {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function toIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function ageLabel(age: number | null | undefined, birth: string | null | undefined): string {
  const years = typeof age === 'number' ? age : (() => {
    const born = parseIsoDate(birth);
    return born ? ageYears(born) : null;
  })();
  if (years == null) return '';
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}

function kind(pronouns: string | null | undefined, name: string) {
  return wordsFor(pronouns, firstWord(name));
}

export function callsYouLabel(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'He calls you';
  if (words.subject === 'she') return 'She calls you';
  if (words.subject === 'they') return 'They call you';
  const who = firstWord(name);
  return who ? `${who} calls you` : 'Calls you';
}

export function storyTitle(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'His story';
  if (words.subject === 'she') return 'Her story';
  if (words.subject === 'they') return 'Their story';
  const who = firstWord(name);
  return who ? `${who}'s story` : 'Story';
}

export function lovesCardTitle(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'Things he loves';
  if (words.subject === 'she') return 'Things she loves';
  if (words.subject === 'they') return 'Things they love';
  const who = firstWord(name);
  return who ? `Things ${who} loves` : 'Things they love';
}

export function lovesSheetTitle(name: string) {
  const who = firstWord(name) || 'your child';
  return `Things ${who} loves`;
}

export function lovesHelp(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'Pick all that fit. Lessons will use the things he loves.';
  if (words.subject === 'she') return 'Pick all that fit. Lessons will use the things she loves.';
  if (words.subject === 'they') return 'Pick all that fit. Lessons will use the things they love.';
  const who = firstWord(name) || 'your child';
  return `Pick all that fit. Lessons will use the things ${who} loves.`;
}

export function talkTitle(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'How he tells you things';
  if (words.subject === 'she') return 'How she tells you things';
  if (words.subject === 'they') return 'How they tell you things';
  const who = firstWord(name);
  return who ? `How ${who} tells you things` : 'How they tell you things';
}

export function lessonsTitle(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'His lessons';
  if (words.subject === 'she') return 'Her lessons';
  if (words.subject === 'they') return 'Their lessons';
  const who = firstWord(name);
  return who ? `${who}'s lessons` : 'Lessons';
}

export function circlePossessive(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  if (words.subject === 'he') return 'his';
  if (words.subject === 'she') return 'her';
  return 'their';
}

export function clock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
