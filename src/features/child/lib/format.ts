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
  Dinosaurs: require('../../../../assets/images/onboarding/l-dino.png'),
  Trains: require('../../../../assets/images/onboarding/l-train.png'),
  Cars: require('../../../../assets/images/onboarding/l-cars.png'),
  Space: require('../../../../assets/images/onboarding/l-space.png'),
  Animals: require('../../../../assets/images/onboarding/l-animals.png'),
  Music: require('../../../../assets/images/onboarding/l-music.png'),
  'Water play': require('../../../../assets/images/onboarding/l-water.png'),
  Bubbles: require('../../../../assets/images/onboarding/l-bubbles.png'),
  Puzzles: require('../../../../assets/images/onboarding/l-puzzles.png'),
  'Building blocks': require('../../../../assets/images/onboarding/l-blocks.png'),
  Blocks: require('../../../../assets/images/onboarding/l-blocks.png'),
  Drawing: require('../../../../assets/images/onboarding/l-drawing.png'),
  Stories: require('../../../../assets/images/onboarding/l-stories.png'),
  Dancing: require('../../../../assets/images/onboarding/l-dancing.png'),
  Outdoors: require('../../../../assets/images/onboarding/l-outdoors.png'),
  Swings: require('../../../../assets/images/onboarding/l-swings.png'),
  Cooking: require('../../../../assets/images/onboarding/l-cooking.png'),
  'Sensory toys': require('../../../../assets/images/onboarding/l-sensory.png'),
  Videos: require('../../../../assets/images/onboarding/l-videos.png'),
};

export const TALK_ART: Record<string, number> = {
  'In sentences': require('../../../../assets/images/onboarding/m-sentences.png'),
  'A few words': require('../../../../assets/images/onboarding/m-words.png'),
  'Signs or gestures': require('../../../../assets/images/onboarding/m-signs.png'),
  'Pictures or symbols': require('../../../../assets/images/onboarding/m-pictures.png'),
  Pictures: require('../../../../assets/images/onboarding/m-pictures.png'),
  'A talker or AAC app': require('../../../../assets/images/onboarding/m-aac.png'),
  'Something else': require('../../../../assets/images/onboarding/m-else.png'),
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

export function pinIntro(pronouns: string | null | undefined, name: string) {
  const who = firstWord(name) || 'your child';
  const words = kind(pronouns, who);
  const own = words.subject === 'he' ? 'his' : words.subject === 'she' ? 'her' : 'their';
  return `You only do this once. The PIN keeps ${who} from leaving child mode on ${own} own. Going into child mode never asks for it.`;
}

export function giveBody(pronouns: string | null | undefined, name: string) {
  const words = kind(pronouns, name);
  const tail = 'To come back, tap the lock in the corner and type your PIN.';
  if (words.subject === 'he') return `He'll see his day, his lessons and his games. ${tail}`;
  if (words.subject === 'she') return `She'll see her day, her lessons and her games. ${tail}`;
  if (words.subject === 'they') return `They'll see their day, their lessons and their games. ${tail}`;
  const who = firstWord(name) || 'They';
  return `${who} will see their day, their lessons and their games. ${tail}`;
}

export function newPinBody(name: string) {
  const who = firstWord(name) || 'your child';
  return `Pick 4 numbers ${who} won't guess. Your old PIN stops working.`;
}

export function clock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
