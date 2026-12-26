import { Platform } from 'react-native';

import { parseApiDate } from '@/utils/when';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const SHORT_DAY: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export type AccessFlags = {
  day: boolean;
  wins: boolean;
  notes: boolean;
  passport: boolean;
  documents: boolean;
};

export type SeeArt = 'day' | 'lessons' | 'notes' | 'wins' | 'passport';

export function isEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function possessive(name: string): string {
  const word = name.trim();
  if (!word) return '';
  const last = word.slice(-1).toLowerCase();
  return last === 's' ? `${word}'` : `${word}'s`;
}

export function inviteLink(code: string): string {
  const trimmed = code.trim();
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/i/${trimmed}`;
  }
  const webBase = process.env.EXPO_PUBLIC_INVITE_LINK_BASE?.trim().replace(/\/$/, '');
  if (webBase) return `${webBase}/i/${trimmed}`;
  return `littlelights://i/${trimmed}`;
}

export function spacedCode(code: string): string {
  const clean = code.replace(/\s/g, '');
  if (clean.length < 2) return clean;
  const mid = Math.ceil(clean.length / 2);
  return `${clean.slice(0, mid)} ${clean.slice(mid)}`;
}

export function roleCode(role: string | null | undefined): string {
  return (role ?? '').trim().toUpperCase();
}

export function circleRolePill(role: string | null | undefined, owner: boolean): string {
  if (owner) return 'You · Owner';
  switch (roleCode(role)) {
    case 'PARENT':
      return 'Parent · Co-parent';
    case 'FAMILY':
    case 'GUARDIAN':
      return 'Family · View & notes';
    case 'CARER':
      return 'Carer · Routines & meds';
    case 'THERAPIST':
      return 'Therapist';
    case 'SCHOOL':
      return 'School';
    default:
      return roleLabel(role);
  }
}

export function pendingInviteLine(role: string | null | undefined, expiresAt: string | null | undefined, state: string | null | undefined): string {
  const label = roleLabel(role);
  if (state === 'expired') return `${label} · Expired`;
  const hours = hoursUntil(expiresAt);
  if (hours == null) return `${label} · Expires in 24h`;
  if (hours <= 0) return `${label} · Expired`;
  return `${label} · Expires in ${hours}h`;
}

export function roleCanDo(role: string | null | undefined): string {
  switch (roleCode(role)) {
    case 'PARENT':
      return 'full access';
    case 'FAMILY':
    case 'GUARDIAN':
      return 'View day, care & notes';
    case 'CARER':
      return 'Routines & log medicines';
    case 'THERAPIST':
      return 'Shared care';
    case 'SCHOOL':
      return 'Shared Lighthouse';
    default:
      return 'what they were invited to see';
  }
}

export function roleLabel(role: string | null | undefined): string {
  switch (roleCode(role)) {
    case 'PARENT':
      return 'Parent';
    case 'FAMILY':
      return 'Family';
    case 'GUARDIAN':
      return 'Guardian';
    case 'CARER':
      return 'Carer';
    case 'THERAPIST':
      return 'Therapist';
    case 'SCHOOL':
      return 'School';
    case 'EXTERNAL_ACCESS':
      return 'Visitor';
    default:
      return 'Family';
  }
}

export function roleColors(role: string | null | undefined): { bg: string; fg: string } {
  switch (roleCode(role)) {
    case 'PARENT':
      return { bg: '#FBE9DC', fg: '#9A4624' };
    case 'THERAPIST':
      return { bg: '#E2EEF8', fg: '#285A86' };
    case 'SCHOOL':
      return { bg: '#ECE8F7', fg: '#4E419C' };
    case 'CARER':
      return { bg: '#FCF0D2', fg: '#83560A' };
    case 'FAMILY':
    case 'GUARDIAN':
      return { bg: '#E2F0E7', fg: '#2A6F4D' };
    default:
      return { bg: '#EFEBE3', fg: '#5C554C' };
  }
}

/** What the list says they can see. Pending rows use invitedLine instead. */
export function seesLine(role: string | null | undefined, dayWord: string): string {
  switch (roleCode(role)) {
    case 'PARENT':
      return 'Everything';
    case 'THERAPIST':
      return 'Passport and speech notes';
    case 'SCHOOL':
      return 'Lessons and notes';
    default:
      return `${dayWord} day, little wins and notes`;
  }
}

/**
 * Switches on the member page. The family route stores a role, not these flags,
 * so this is the access that role stands for.
 */
export function flagsForRole(role: string | null | undefined): AccessFlags {
  switch (roleCode(role)) {
    case 'PARENT':
      return { day: true, wins: true, notes: true, passport: true, documents: true };
    case 'THERAPIST':
      return { day: false, wins: false, notes: true, passport: true, documents: false };
    case 'SCHOOL':
      return { day: true, wins: false, notes: true, passport: false, documents: false };
    default:
      return { day: true, wins: true, notes: true, passport: true, documents: false };
  }
}

export function seeChips(role: string | null | undefined, childName: string): { art: SeeArt; label: string }[] {
  const day = childName ? `${possessive(childName)} day` : 'Their day';
  switch (roleCode(role)) {
    case 'SCHOOL':
      return [
        { art: 'day', label: day },
        { art: 'lessons', label: 'Lessons' },
        { art: 'notes', label: 'Notes' },
      ];
    case 'THERAPIST':
      return [
        { art: 'passport', label: 'Passport' },
        { art: 'notes', label: 'Notes' },
        { art: 'lessons', label: 'Lessons' },
      ];
    default:
      return [
        { art: 'day', label: day },
        { art: 'wins', label: 'Little wins' },
        { art: 'notes', label: 'Notes' },
      ];
  }
}

function parsed(iso: string | null | undefined): Date | null {
  return parseApiDate(iso);
}

export function weekdayName(iso: string | null | undefined): string {
  const date = parsed(iso);
  if (!date) return '';
  return WEEKDAYS[date.getDay()] ?? '';
}

export function sinceMonth(iso: string | null | undefined): string {
  const date = parsed(iso);
  if (!date) return '';
  return MONTHS[date.getMonth()] ?? '';
}

export function hoursUntil(iso: string | null | undefined, now = Date.now()): number | null {
  const date = parsed(iso);
  if (!date) return null;
  return Math.ceil((date.getTime() - now) / 3_600_000);
}

export function invitedLine(createdAt: string | null | undefined): string {
  const day = weekdayName(createdAt);
  return day ? `Invited ${day} · not opened yet` : 'Invited · not opened yet';
}

export function pendingStatus(
  expiresAt: string | null | undefined,
  state: string | null | undefined,
  fresh: boolean,
): string {
  if (fresh) return 'New invite sent · expires in 24 hours';
  if (state === 'cancelled') return 'This invite was cancelled';
  const hours = hoursUntil(expiresAt);
  if (state === 'expired' || (hours != null && hours <= 0)) return 'This invite has run out';
  if (hours == null) return 'Not opened yet';
  const unit = hours === 1 ? 'hour' : 'hours';
  return `Not opened yet · expires in ${hours} ${unit}`;
}

export function askedAgo(iso: string | null | undefined, now = Date.now()): string {
  const date = parsed(iso);
  if (!date) return '';
  const mins = Math.max(1, Math.round((now - date.getTime()) / 60_000));
  if (mins < 60) return `asked ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `asked ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  return `asked ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export function dateWeekday(iso: string | null | undefined): string {
  if (!iso) return '';
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return '';
  return WEEKDAYS[new Date(year, month - 1, day).getDay()] ?? '';
}

export function reminderWhen(item: {
  title: string;
  time_local: string;
  on_date?: string | null;
  days?: string[] | null;
}): string {
  const fromDate = dateWeekday(item.on_date);
  const fromDays = item.days?.map((day) => SHORT_DAY[day]).find(Boolean) ?? '';
  const day = fromDate || fromDays;
  const [hourText, minuteText] = item.time_local.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const time =
    Number.isInteger(hour) && Number.isInteger(minute)
      ? `${hour % 12 || 12}:${String(minute).padStart(2, '0')}`
      : '';
  if (day && time) return `${day} ${item.title}, ${time}`;
  if (time) return `${item.title}, ${time}`;
  return item.title;
}
