import type { DayItem } from '@/api/schemas';

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const LONG: Record<(typeof SHORT)[number], string> = {
  Mon: 'Mondays',
  Tue: 'Tuesdays',
  Wed: 'Wednesdays',
  Thu: 'Thursdays',
  Fri: 'Fridays',
  Sat: 'Saturdays',
  Sun: 'Sundays',
};
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function clockFromIso(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const hour = date.getHours() % 12 || 12;
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${hour}:${minute}`;
}

export function longDate(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  const month = date.toLocaleDateString('en-GB', { month: 'long' });
  return `${WEEKDAY[date.getDay()] ?? ''} ${date.getDate()} ${month}`;
}

export function localIsoDate(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function clock(hhmm: string, withPeriod: boolean): string {
  const [hourText, minuteText] = hhmm.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return hhmm;
  const period = hour >= 12 ? 'PM' : 'AM';
  const twelve = hour % 12 || 12;
  const body = `${twelve}:${String(minute).padStart(2, '0')}`;
  return withPeriod ? `${body} ${period}` : body;
}

export function laterTime(hhmm: string): string {
  const [hourText, minuteText] = hhmm.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return hhmm;
  const total = (hour * 60 + minute + 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function joinPhrase(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function formatDays(days: string[], style: 'short' | 'long'): string {
  const chosen = SHORT.filter((day) => days.includes(day));
  if (chosen.length === 0) return '';
  if (chosen.length === SHORT.length) return 'Every day';
  const labels = chosen.map((day) => (style === 'long' ? LONG[day] : day));
  return joinPhrase(labels);
}

export function weekdayLong(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return WEEKDAY[date.getDay()] ?? '';
}

export function listDetail(item: DayItem, skipped: boolean): string {
  if (skipped) return 'Skipped for today';
  if (item.detail) return item.detail;
  if (item.kind === 'REMINDER') {
    const days = formatDays(item.days ?? [], 'long');
    return days ? `Reminder · ${days}` : 'Reminder';
  }
  if (item.kind === 'APPOINTMENT') return item.location || 'Visit';
  if (item.kind === 'LESSON') {
    const days = formatDays(item.days ?? [], 'short');
    return days ? `Lesson · ${days}` : 'Lesson';
  }
  const days = formatDays(item.days ?? [], 'short');
  return days || 'Routine';
}

export function withLine(names: string[]): string {
  if (names.length === 0) return '';
  return `with ${joinPhrase(names)}`;
}

export function himselfLabel(pronouns: string | null | undefined): string {
  if (pronouns === 'SHE') return 'She did it herself';
  if (pronouns === 'THEY' || pronouns === 'OTHER' || pronouns === 'UNSAID') return 'They did it themselves';
  return 'He did it himself';
}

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
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const STRIP = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const SINGULAR: Record<(typeof SHORT)[number], string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function weekStartIso(now = new Date()): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localIsoDate(date);
}

export function addIsoDays(iso: string, days: number): string {
  const date = parseIsoDate(iso) ?? new Date();
  date.setDate(date.getDate() + days);
  return localIsoDate(date);
}

export function dayKeyFromIso(iso: string): (typeof SHORT)[number] {
  const date = parseIsoDate(iso);
  const index = date ? (date.getDay() + 6) % 7 : 0;
  return SHORT[index] ?? 'Mon';
}

export function weekdayName(iso: string): string {
  return SINGULAR[dayKeyFromIso(iso)];
}

export function stripLetter(iso: string): string {
  return STRIP[SHORT.indexOf(dayKeyFromIso(iso))] ?? 'M';
}

export function dayOfMonth(iso: string): number {
  return parseIsoDate(iso)?.getDate() ?? 0;
}

export function shortDow(iso: string): string {
  const date = parseIsoDate(iso);
  return (date ? DOW3[date.getDay()] : 'Mon').toUpperCase();
}

export function shortVisitWhen(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return `${DOW3[date.getDay()]} ${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
}

export function monthDayLabel(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function rangeLabel(startIso: string): string {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(addIsoDays(startIso, 6));
  if (!start || !end) return startIso;
  const startMonth = MONTHS[start.getMonth()];
  const endMonth = MONTHS[end.getMonth()];
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()} to ${end.getDate()} ${startMonth}`;
  }
  if (start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()} ${startMonth} to ${end.getDate()} ${endMonth}`;
  }
  return `${start.getDate()} ${startMonth} ${start.getFullYear()} to ${end.getDate()} ${endMonth} ${end.getFullYear()}`;
}

export function monthTitle(year: number, monthIndex: number, now = new Date()): string {
  const name = MONTHS[monthIndex] ?? '';
  return year === now.getFullYear() ? name : `${name} ${year}`;
}

export function monthMondays(year: number, monthIndex: number): string[] {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const cursor = new Date(first);
  cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
  const mondays: string[] = [];
  while (cursor <= last) {
    mondays.push(localIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }
  return mondays;
}

export function cadenceText(days: string[] | null | undefined): string {
  const chosen = SHORT.filter((day) => days?.includes(day));
  if (chosen.length === 0) return '';
  if (chosen.length === SHORT.length) return 'every day';
  if (chosen.length === 1) return `every ${SINGULAR[chosen[0]]}`;
  return formatDays([...chosen], 'short');
}

export function reminderLabel(minutes: number | null | undefined): string {
  if (minutes == null) return 'No reminder';
  if (minutes === 0) return 'At the time';
  if (minutes === 15) return '15 minutes before';
  if (minutes === 60) return '1 hour before';
  if (minutes === 24 * 60) return '1 day before';
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} before`;
  }
  return `${minutes} minutes before`;
}

export function clockToDate(hhmm: string, now = new Date()): Date {
  const [hourText, minuteText] = hhmm.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(now);
  if (Number.isInteger(hour) && Number.isInteger(minute)) date.setHours(hour, minute, 0, 0);
  return date;
}

export function dateToClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
