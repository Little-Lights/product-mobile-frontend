import type { ImageSource } from 'expo-image';

import type { CategoryRead, SkillRead } from '@/api/schemas';
import type { ChildWords } from '@/features/onboarding/profile-catalog';
import { parent } from '@/theme/tokens';

export const TILES = [
  parent.tile.peach,
  parent.tile.sky,
  parent.tile.butter,
  parent.tile.sage,
  parent.tile.blush,
  parent.tile.lilac,
] as const;

const art = {
  dressed: require('../../../assets/images/learn/v11-onboarding-ico11-a-dressed.png'),
  washing: require('../../../assets/images/learn/v11-onboarding-ico11-a-washing.png'),
  meal: require('../../../assets/images/learn/v11-onboarding-ico11-a-meal.png'),
  talk: require('../../../assets/images/learn/v11-onboarding-ico11-a-talk.png'),
  feelings: require('../../../assets/images/learn/v11-onboarding-ico11-a-feelings.png'),
  play: require('../../../assets/images/learn/v11-onboarding-ico11-a-play.png'),
  out: require('../../../assets/images/learn/v11-onboarding-ico11-a-out.png'),
  hero: require('../../../assets/images/learn/v12-screens-gen-play.jpg'),
  sprout: require('../../../assets/images/learn/v12-screens-ico-sprout.png'),
  playDisc: require('../../../assets/images/learn/v12-screens-ico-play.png'),
  note: require('../../../assets/images/learn/v12-screens-ico-note.png'),
  quiet: require('../../../assets/images/learn/v12-screens-ico-quiet.png'),
} as const;

export const learnArt = art;

export function categoryArt(name: string): ImageSource | null {
  const key = name.toLowerCase();
  if (key.includes('dress')) return art.dressed;
  if (key.includes('wash') || key.includes('teeth')) return art.washing;
  if (key.includes('meal') || key.includes('food') || key.includes('eat')) return art.meal;
  if (key.includes('talk') || key.includes('ask')) return art.talk;
  if (key.includes('feel') || key.includes('calm')) return art.feelings;
  if (key.includes('play') || key.includes('turn')) return art.play;
  if (key.includes('out') || key.includes('about') || key.includes('road') || key.includes('shop')) return art.out;
  return null;
}

export function categoryTileColor(name: string, index: number): string {
  const key = name.toLowerCase();
  if (key.includes('dress')) return parent.tile.peach;
  if (key.includes('wash') || key.includes('teeth')) return parent.tile.sky;
  if (key.includes('meal') || key.includes('food')) return parent.tile.butter;
  if (key.includes('talk') || key.includes('ask')) return parent.tile.sage;
  if (key.includes('feel') || key.includes('calm')) return parent.tile.blush;
  if (key.includes('play') || key.includes('turn')) return parent.tile.lilac;
  if (key.includes('out') || key.includes('about')) return parent.tile.sky;
  return TILES[index % TILES.length] ?? parent.tile.butter;
}

export function lessonsLine(count: number | null | undefined) {
  if (count == null) return '';
  if (count === 1) return '1 lesson';
  return `${count} lessons`;
}

export function minutesGamesLine(minutes: number | null | undefined, games: number | null | undefined) {
  const parts: string[] = [];
  if (minutes != null && minutes > 0) parts.push(`${minutes} min`);
  if (games != null && games > 0) parts.push(games === 1 ? '1 game' : `${games} games`);
  return parts.join(' · ');
}

export function practiseHeading(words: ChildWords) {
  if (words.subject === 'he') return "What he'll practise";
  if (words.subject === 'she') return "What she'll practise";
  if (words.subject === 'they') return "What they'll practise";
  return `What ${words.subject} will practise`;
}

export function weekTitle(words: ChildWords) {
  return `${words.cap} week`;
}

export function weekBody(words: ChildWords) {
  return `What ${words.subject} did, and what helped`;
}

export function gameLabel(type: string | null | undefined) {
  const key = (type ?? '').toUpperCase();
  if (key === 'QUIZ') return 'Quiz';
  if (key === 'IMAGE_GUESS') return 'Picture guess';
  if (key === 'SPELLING') return 'Spelling';
  if (key === 'DRAWING') return 'Tracing';
  if (!type) return 'Game';
  return type
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function gameSub(type: string | null | undefined, count: number) {
  const key = (type ?? '').toUpperCase();
  if (key === 'QUIZ') return count === 1 ? '1 question' : `${count} questions`;
  if (key === 'IMAGE_GUESS') return count === 1 ? '1 picture' : `${count} pictures`;
  if (key === 'SPELLING') return count === 1 ? '1 word' : `${count} words`;
  if (key === 'DRAWING') return count > 0 ? `${count} traces` : 'Tracing';
  return count === 1 ? '1 item' : `${count} items`;
}

export type LessonGroup = {
  id: number;
  name: string;
  thumbnail_url?: string | null;
  skills: SkillRead[];
};

export function groupLessons(categories: CategoryRead[], skills: SkillRead[]): LessonGroup[] {
  const byCategory = new Map<number, SkillRead[]>();
  for (const skill of skills) {
    const list = byCategory.get(skill.category_id) ?? [];
    list.push(skill);
    byCategory.set(skill.category_id, list);
  }
  const used = new Set<number>();
  const groups: LessonGroup[] = [];
  for (const category of categories) {
    const rows = byCategory.get(category.id) ?? [];
    if (!rows.length) continue;
    used.add(category.id);
    groups.push({
      id: category.id,
      name: category.name,
      thumbnail_url: category.thumbnail_url,
      skills: rows,
    });
  }
  const rest = skills.filter((skill) => !used.has(skill.category_id));
  if (rest.length) groups.push({ id: 0, name: 'Lessons', thumbnail_url: null, skills: rest });
  return groups;
}

export function byPosition<T extends { id: number }>(rows: T[]) {
  return [...rows].sort((a, b) => a.id - b.id);
}

export function whenLine(days: string[] | null | undefined, timeOfDay: string | null | undefined) {
  const dayPart =
    !days?.length || days.length >= 7
      ? 'Every day'
      : days.length === 1
        ? days[0]
        : days.join(', ');
  const time =
    timeOfDay === 'MORNING'
      ? 'morning'
      : timeOfDay === 'BEDTIME'
        ? 'evening'
        : timeOfDay === 'AFTER_DINNER'
          ? 'after school'
          : '';
  return time ? `${dayPart} · ${time}` : dayPart;
}
