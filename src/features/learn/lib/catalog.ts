import type { ImageSource } from 'expo-image';

import type { CategoryRead, SkillRead } from '@/api/schemas';
import type { ChildWords } from '@/constants/profile-catalog';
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
  dressed: require('../../../../assets/images/learn/v11-onboarding-ico11-a-dressed.png'),
  washing: require('../../../../assets/images/learn/v11-onboarding-ico11-a-washing.png'),
  meal: require('../../../../assets/images/learn/v11-onboarding-ico11-a-meal.png'),
  talk: require('../../../../assets/images/learn/v11-onboarding-ico11-a-talk.png'),
  feelings: require('../../../../assets/images/learn/v11-onboarding-ico11-a-feelings.png'),
  play: require('../../../../assets/images/learn/v11-onboarding-ico11-a-play.png'),
  out: require('../../../../assets/images/learn/v11-onboarding-ico11-a-out.png'),
  hero: require('../../../../assets/images/learn/v12-screens-gen-play.jpg'),
  sprout: require('../../../../assets/images/learn/v12-screens-ico-sprout.png'),
  playDisc: require('../../../../assets/images/learn/v12-screens-ico-play.png'),
  note: require('../../../../assets/images/learn/v12-screens-ico-note.png'),
  quiet: require('../../../../assets/images/learn/v12-screens-ico-quiet.png'),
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
  if (key.includes('authored')) return art.note;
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
  if (key.includes('authored')) return parent.tile.lilac;
  return TILES[index % TILES.length] ?? parent.tile.butter;
}

export const AUTHORED_CATEGORY_ID = -1;
export const AUTHORED_CATEGORY_PARAM = 'authored';

export function browseCategoryParam(categoryId: number) {
  return categoryId === AUTHORED_CATEGORY_ID ? AUTHORED_CATEGORY_PARAM : String(categoryId);
}

export function parseBrowseCategory(value: string | undefined) {
  if (!value) return 0;
  if (value === AUTHORED_CATEGORY_PARAM) return AUTHORED_CATEGORY_ID;
  const id = Number(value);
  return Number.isInteger(id) ? id : 0;
}

export function isAuthoredSkill(skill: { created_by?: number | null }, userId: number) {
  return userId > 0 && Number(skill.created_by) === userId;
}

export function lessonsLine(count: number | null | undefined) {
  if (count == null) return '';
  if (count === 1) return '1 lesson';
  return `${count} lessons`;
}

export function minutesGamesLine(minutes: number | null | undefined, questions: number | null | undefined) {
  const parts: string[] = [];
  if (minutes != null && minutes > 0) parts.push(`${minutes} min`);
  if (questions != null && questions > 0) parts.push(questions === 1 ? '1 question' : `${questions} questions`);
  return parts.join(' · ');
}

export function questionsLine(count: number | null | undefined) {
  if (count == null || count <= 0) return '';
  if (count === 1) return '1 question';
  return `${count} questions`;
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
