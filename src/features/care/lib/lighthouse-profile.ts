import type { ChildRead } from '@/api/schemas';
import type { LoveItem, TalkRow } from '@/features/care/stores/lighthouse-store';

const TALK_FROM_PROFILE: Record<string, { detail: string; art: TalkRow['art'] }> = {
  'In sentences': { detail: 'Full sentences, most of the time', art: 'sentences' },
  'A few words': { detail: 'Single words or short phrases', art: 'words' },
  'Signs or gestures': { detail: 'Pointing, leading you, Makaton', art: 'speech' },
  'Pictures or symbols': { detail: 'Picture cards or a visual schedule', art: 'pictures' },
  'A talker or AAC app': { detail: 'Like Proloquo2Go or TD Snap', art: 'speech' },
  'Something else': { detail: '', art: 'speech' },
};

function labels(value: string[] | null | undefined): string[] {
  return (value ?? []).map((item) => item.trim()).filter(Boolean);
}

export function bioFromChild(child: ChildRead | null | undefined): string {
  const parts = labels(child?.story);
  const note = child?.story_note?.trim() ?? '';
  if (note) parts.push(note);
  return parts.join(' · ');
}

export function lovesFromChild(child: ChildRead | null | undefined): LoveItem[] {
  return labels(child?.loves).map((label, index) => ({ id: `love-${index + 1}`, label }));
}

export function communicationFromChild(child: ChildRead | null | undefined): TalkRow[] {
  const note = child?.communication_note?.trim() ?? '';
  return labels(child?.communication).map((title, index) => {
    const mapped = TALK_FROM_PROFILE[title] ?? { detail: '', art: 'speech' as const };
    return {
      id: `talk-${index + 1}`,
      title,
      detail: title === 'Something else' && note ? note : mapped.detail,
      art: mapped.art,
    };
  });
}

export function talkGuidanceFromChild(child: ChildRead | null | undefined): string {
  return child?.communication_note?.trim() ?? '';
}

export function withChildProfile<T extends { bio: string; thingsLoved: LoveItem[]; communication: TalkRow[]; talkGuidance: string }>(
  record: T,
  child: ChildRead | null | undefined,
): T {
  if (!child) return record;
  return {
    ...record,
    bio: record.bio.trim() || bioFromChild(child),
    thingsLoved: record.thingsLoved.length ? record.thingsLoved : lovesFromChild(child),
    communication: record.communication.length ? record.communication : communicationFromChild(child),
    talkGuidance: record.talkGuidance.trim() || talkGuidanceFromChild(child),
  };
}

export function lighthouseNeedsProfileSeed(
  record: { bio: string; thingsLoved: LoveItem[]; communication: TalkRow[]; talkGuidance: string },
  child: ChildRead | null | undefined,
): boolean {
  if (!child) return false;
  return (
    (!record.bio.trim() && Boolean(bioFromChild(child))) ||
    (record.thingsLoved.length === 0 && lovesFromChild(child).length > 0) ||
    (record.communication.length === 0 && communicationFromChild(child).length > 0) ||
    (!record.talkGuidance.trim() && Boolean(talkGuidanceFromChild(child)))
  );
}
