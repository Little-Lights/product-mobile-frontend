import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { parseApiDate } from '@/utils/when';

export type PausedLesson = {
  scheduleId: number;
  skillId: number;
  at: string;
};

function clean(rows: PausedLesson[] | null): PausedLesson[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row) =>
      row &&
      Number.isInteger(row.scheduleId) &&
      row.scheduleId > 0 &&
      Number.isInteger(row.skillId) &&
      row.skillId > 0 &&
      typeof row.at === 'string',
  );
}

export async function readPaused(childId: number): Promise<PausedLesson[]> {
  if (!childId) return [];
  return clean(await readDeviceJson<PausedLesson[]>(`ll.paused.${childId}`));
}

export async function writePaused(childId: number, rows: PausedLesson[]): Promise<void> {
  if (!childId) return;
  await writeDeviceJson(`ll.paused.${childId}`, rows);
}

export function pausedOn(iso: string): string {
  const date = parseApiDate(iso);
  if (!date) return 'Paused by you';
  const label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `Paused by you, ${label}`;
}
