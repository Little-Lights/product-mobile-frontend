/**
 * Count with Pip stops. Titles and rules match the backend seed.
 * The server title is shown when the catalog or detail request succeeds.
 */

export const COUNT_WITH_PIP_SLUG = 'count-with-pip';
export const COUNT_SHOW = ['apples', 'dots', 'numbers'] as const;

export type CountShow = (typeof COUNT_SHOW)[number];

export type CountStopRules = {
  op: string;
  max?: number;
  show?: CountShow[] | string;
  hide_after_ms?: number;
};

export type CountStopDef = {
  index: number;
  slug: string;
  title: string;
  parent_description: string;
  levels: number;
  rules: CountStopRules;
};

export const COUNT_STOPS: CountStopDef[] = [
  { index: 1, slug: 'count-5', title: 'Count to 5', parent_description: 'Counts apples up to 5', levels: 3, rules: { op: 'count', max: 5, show: [...COUNT_SHOW] } },
  { index: 2, slug: 'quick-look', title: 'Quick look', parent_description: 'Sees a small group for a moment', levels: 3, rules: { op: 'subitize', max: 5, show: [...COUNT_SHOW], hide_after_ms: 2000 } },
  { index: 3, slug: 'count-10', title: 'Count to 10', parent_description: 'Counts apples up to 10', levels: 3, rules: { op: 'count', max: 10, show: [...COUNT_SHOW] } },
  { index: 4, slug: 'numbers-20', title: 'Numbers to 20', parent_description: 'Finds the next or previous number to 20', levels: 3, rules: { op: 'next_prev', max: 20, show: [...COUNT_SHOW] } },
  { index: 5, slug: 'more-less', title: 'More or less', parent_description: 'Compares two groups up to 10', levels: 3, rules: { op: 'compare', max: 10, show: [...COUNT_SHOW] } },
  { index: 6, slug: 'make-10', title: 'What comes next', parent_description: 'Finds the missing number in order', levels: 3, rules: { op: 'order', max: 20, show: [...COUNT_SHOW] } },
  { index: 7, slug: 'add-10', title: 'Add together', parent_description: 'Adds two groups up to 10', levels: 3, rules: { op: 'add', max: 10, show: [...COUNT_SHOW] } },
  { index: 8, slug: 'take-away-10', title: 'Take away', parent_description: 'Takes away from a group up to 10', levels: 3, rules: { op: 'subtract', max: 10, show: [...COUNT_SHOW] } },
  { index: 9, slug: 'missing', title: 'Missing number', parent_description: 'Finds the missing part of a sum', levels: 3, rules: { op: 'missing_addend', max: 10, show: [...COUNT_SHOW] } },
  { index: 10, slug: 'add-sub-20', title: 'Adding and taking away to 20', parent_description: 'Adds and takes away up to 20', levels: 3, rules: { op: 'add_sub', max: 20, show: [...COUNT_SHOW] } },
  { index: 11, slug: 'sharing', title: 'Fair sharing', parent_description: 'Shares a group equally with friends', levels: 3, rules: { op: 'share', max: 16, show: [...COUNT_SHOW] } },
];

let liveStops: CountStopDef[] = COUNT_STOPS;

function asShow(value: unknown): CountShow[] | string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.filter((item): item is CountShow => item === 'apples' || item === 'dots' || item === 'numbers');
  return undefined;
}

export function rememberCountStops(
  stops: { index: number; slug: string; title: string; parent_description: string; levels: number; rules: Record<string, unknown> }[] | undefined,
): void {
  if (!stops?.length) {
    liveStops = COUNT_STOPS;
    return;
  }
  liveStops = stops.map((stop) => {
    const local = COUNT_STOPS.find((row) => row.index === stop.index);
    const rules = stop.rules ?? {};
    return {
      index: stop.index,
      slug: stop.slug || local?.slug || `stop-${stop.index}`,
      title: stop.title || local?.title || `Stop ${stop.index}`,
      parent_description: stop.parent_description || local?.parent_description || '',
      levels: stop.levels || local?.levels || 3,
      rules: {
        op: typeof rules.op === 'string' ? rules.op : local?.rules.op || 'count',
        max: typeof rules.max === 'number' ? rules.max : local?.rules.max,
        show: asShow(rules.show) ?? local?.rules.show,
        hide_after_ms: typeof rules.hide_after_ms === 'number' ? rules.hide_after_ms : local?.rules.hide_after_ms,
      },
    };
  });
}

export function countStops(): CountStopDef[] {
  return liveStops;
}

export function countStopCount(): number {
  return liveStops.length;
}

export function countStopByIndex(index: number): CountStopDef {
  return (
    liveStops.find((stop) => stop.index === index) ??
    COUNT_STOPS.find((stop) => stop.index === index) ?? {
      index,
      slug: `stop-${index}`,
      title: `Stop ${index}`,
      parent_description: '',
      levels: 3,
      rules: { op: 'count', max: 10, show: [...COUNT_SHOW] },
    }
  );
}

export function progressLabelFor(stopIndex: number, title?: string): string {
  const stop = countStopByIndex(stopIndex);
  return `${title || stop.title} · stop ${stop.index} of ${countStopCount()}`;
}

export function showForLevel(level: number, rules: CountStopRules): CountShow {
  void rules;
  if (level <= 1) return 'apples';
  if (level === 2) return 'apples';
  return 'dots';
}

export function layoutForStop(stop: CountStopDef): 'scatter' | 'quick' | 'ten_frame' | 'number_line' | 'baskets' {
  if (stop.slug === 'quick-look') return 'quick';
  if (stop.slug === 'count-10' || stop.slug === 'make-10') return 'ten_frame';
  if (stop.slug === 'numbers-20') return 'number_line';
  if (stop.slug === 'more-less' || stop.slug === 'sharing') return 'baskets';
  return 'scatter';
}
