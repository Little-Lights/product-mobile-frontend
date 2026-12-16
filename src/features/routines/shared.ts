import { ApiError, messageFor } from '@/api/errors';

export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export const PARTS = [
  { id: 'morning', label: 'Morning', time: '07:30' },
  { id: 'midday', label: 'Midday', time: '12:00' },
  { id: 'evening', label: 'Evening', time: '18:00' },
] as const;

export type PartId = (typeof PARTS)[number]['id'] | 'exact';

export const HELP = [
  { id: 'every', title: 'Pip shows every step', detail: 'Moving pictures and Pip\u2019s voice' },
  { id: 'pictures', title: 'Pictures only', detail: 'He taps each picture' },
  { id: 'checklist', title: 'Short checklist', detail: 'For when he knows it' },
] as const;

export type HelpId = (typeof HELP)[number]['id'];

export const TEMPLATES: { name: string; pic: string }[] = [
  { name: 'Pack his bag', pic: 'steps' },
  { name: 'Toilet', pic: 'steps' },
  { name: 'Bath time', pic: 'bath' },
  { name: 'Shoes on', pic: 'shoes' },
  { name: 'Snack time', pic: 'play' },
  { name: 'Bedtime', pic: 'quiet' },
];

export function helpId(level: string | null | undefined): HelpId {
  if (level === '2' || level === 'pictures') return 'pictures';
  if (level === '3' || level === 'checklist') return 'checklist';
  return 'every';
}

export function helpTitle(level: string | null | undefined): string {
  return HELP.find((row) => row.id === helpId(level))?.title ?? HELP[0].title;
}

export function picFor(name: string): string {
  const key = name.toLowerCase();
  if (key.includes('swim')) return 'swim';
  if (key.includes('teeth') || key.includes('brush')) return 'teeth';
  if (key.includes('shoe')) return 'shoes';
  if (key.includes('bath')) return 'bath';
  if (key.includes('snack') || key.includes('eat') || key.includes('play')) return 'play';
  if (key.includes('bed') || key.includes('sleep') || key.includes('story') || key.includes('quiet')) return 'quiet';
  return 'steps';
}

export function explain(error: unknown): string {
  return error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
}

export function parseClock(value: string): string | null {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(value.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const period = match[3]?.toLowerCase();
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute > 59) return null;
  if (period) {
    if (hour < 1 || hour > 12) return null;
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;
  } else if (hour > 23) {
    return null;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function prettyTime(hhmm: string): string {
  const [hourText, minuteText] = hhmm.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return hhmm;
  const period = hour >= 12 ? 'pm' : 'am';
  const twelve = hour % 12 || 12;
  return `${twelve}:${String(minute).padStart(2, '0')} ${period}`;
}

export function thisHour(): string {
  return `${String(new Date().getHours()).padStart(2, '0')}:00`;
}
