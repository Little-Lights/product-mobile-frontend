import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type LessonMarkState = 'DONE' | 'SKIPPED';

export type LessonMark = {
  scheduleId: number;
  onDate: string;
  state: LessonMarkState;
};

function key(childId: number): string {
  return `ll.lessonMarks.${childId}`;
}

function clean(rows: LessonMark[] | null): LessonMark[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row) =>
      row &&
      Number.isInteger(row.scheduleId) &&
      row.scheduleId > 0 &&
      typeof row.onDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.onDate) &&
      (row.state === 'DONE' || row.state === 'SKIPPED'),
  );
}

export async function readLessonMarks(childId: number): Promise<LessonMark[]> {
  if (childId < 1) return [];
  return clean(await readDeviceJson<LessonMark[]>(key(childId)));
}

export async function setLessonMark(
  childId: number,
  scheduleId: number,
  onDate: string,
  state: LessonMarkState | null,
): Promise<void> {
  if (childId < 1 || scheduleId < 1) return;
  const current = await readLessonMarks(childId);
  const next = current.filter((row) => !(row.scheduleId === scheduleId && row.onDate === onDate));
  if (state) next.push({ scheduleId, onDate, state });
  await writeDeviceJson(key(childId), next);
}
