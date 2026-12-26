import type { ImageSource } from 'expo-image';

import type { GameQuestion, SkillStep } from '@/api/schemas';
import { lessonArt } from '@/features/learn/lib/lesson-art';
import { sprite } from '@/features/child-mode/lib/sprites';
import { mediaUrl } from '@/utils/media';

export type QuizArt = { uri: string } | ImageSource;

const hat = require('../../../../assets/images/kid/games/hat.png') as ImageSource;
const sock = require('../../../../assets/images/kid/games/sock.png') as ImageSource;

const STOP = new Set([
  'the',
  'and',
  'his',
  'her',
  'your',
  'with',
  'for',
  'only',
  'all',
  'any',
  'not',
  'you',
  'him',
  'she',
  'they',
  'them',
  'this',
  'that',
  'from',
  'into',
  'onto',
  'are',
  'was',
  'were',
  'should',
  'would',
  'could',
  'does',
  'did',
  'how',
  'what',
  'when',
  'which',
  'who',
  'why',
]);

const brushLesson = require('../../../../assets/images/learn/lessons/brushing-teeth.png') as ImageSource;
const cupLesson = require('../../../../assets/images/learn/lessons/drinking-from-a-cup.png') as ImageSource;
const mealLesson = require('../../../../assets/images/learn/lessons/sitting-at-the-table.png') as ImageSource;
const morningLesson = require('../../../../assets/images/learn/categories/school-mornings.png') as ImageSource;
const noneLesson = require('../../../../assets/images/learn/lessons/yes-and-no.png') as ImageSource;

const LOCAL: [string, ImageSource][] = [
  ['toothbrush', sprite.brush],
  ['toothpaste', brushLesson],
  ['fluoride', brushLesson],
  ['brush teeth', sprite.brush],
  ['brushing teeth', sprite.brush],
  ['dab', brushLesson],
  ['water', sprite.water],
  ['rinse', sprite.water],
  ['spit', sprite.water],
  ['cupful', sprite.water],
  ['cup', cupLesson],
  ['soap', sprite.soap],
  ['wash hands', sprite.soap],
  ['washing hands', sprite.soap],
  ['bath', sprite.bath],
  ['toilet', sprite.toilet],
  ['shirt', sprite.shirt],
  ['tshirt', sprite.shirt],
  ['t shirt', sprite.shirt],
  ['hat', hat],
  ['sock', sock],
  ['socks', sock],
  ['boots', sprite.boots],
  ['boot', sprite.boots],
  ['raincoat', sprite.raincoat],
  ['sandals', sprite.sandals],
  ['sunglasses', sprite.sunglasses],
  ['apple', sprite.apple],
  ['banana', sprite.banana],
  ['cereal', sprite.cereal],
  ['yogurt', sprite.yogurt],
  ['crackers', sprite.crackers],
  ['lunch', mealLesson],
  ['book', sprite.book],
  ['flower', sprite.flower],
  ['star', sprite.star],
  ['sneakers', sprite.sneakers],
  ['shoes', sprite.sneakers],
  ['backpack', sprite.backpack],
  ['happy', sprite.happy],
  ['sad', sprite.sad],
  ['tired', sprite.tired],
  ['worried', sprite.worried],
  ['angry', sprite.cross],
  ['excited', sprite.excited],
  ['sleep', sprite.sleepy],
  ['sleepy', sprite.sleepy],
  ['bedtime', sprite.sleepy],
  ['morning', morningLesson],
  ['night', sprite.sleepy],
  ['none', noneLesson],
  ['nothing', noneLesson],
  ['never', noneLesson],
  ['help', sprite.help],
  ['break', sprite.break],
  ['hungry', sprite.hungry],
  ['loud', sprite.loud],
];

const FILL: ImageSource[] = [
  sprite.brush,
  sprite.water,
  sprite.happy,
  sprite.sad,
  sprite.star,
  sprite.book,
  sprite.apple,
  sprite.soap,
  sprite.sleepy,
  sprite.help,
  brushLesson,
  cupLesson,
  mealLesson,
  noneLesson,
];

function plain(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function words(value: string): string[] {
  return plain(value)
    .split(' ')
    .filter((word) => word.length >= 3 && !STOP.has(word));
}

function wordHit(needle: string, hay: Set<string>): boolean {
  if (hay.has(needle)) return true;
  for (const word of hay) {
    if (needle.length >= 3 && word.length >= 3 && (word.startsWith(needle) || needle.startsWith(word))) return true;
  }
  return false;
}

function labelHits(label: string, name: string): boolean {
  const key = plain(label);
  if (!key || !name) return false;
  if (key === name) return true;
  const parts = key.split(' ');
  if (parts.includes(name)) return true;
  if (name.includes(' ') && key.includes(name)) return true;
  if (name.length < 3) return false;
  return parts.some((word) => word === name || word.startsWith(name));
}

export function localArtFor(label: string): ImageSource | null {
  const key = plain(label);
  if (!key) return null;
  for (const [name, art] of LOCAL) {
    if (labelHits(label, name)) return art;
  }
  return lessonArt(label, '');
}

function optionStepScore(label: string, step: SkillStep): number {
  const key = plain(label);
  if (!key) return 0;
  const title = plain(step.title ?? '');
  const description = plain(step.description ?? '');
  if (title && title === key) return 100;
  if (description && description === key) return 96;
  if (title.length >= 4 && (key.includes(title) || title.includes(key))) return 88;
  if (key.length >= 6 && description.includes(key)) return 82;
  const keyWords = words(label);
  if (keyWords.length === 0) return 0;
  const hay = new Set(words(`${step.title ?? ''} ${step.description ?? ''}`));
  const hits = keyWords.filter((word) => wordHit(word, hay));
  if (hits.length === 0) return 0;
  if (hits.length === keyWords.length && keyWords.length >= 2) return 70 + hits.length;
  if (hits.length >= 2) return 48 + hits.length * 6;
  if (hits.length === 1 && keyWords.length === 1 && (hits[0]?.length ?? 0) >= 5) return 40;
  return 0;
}

function questionStepScore(label: string, step: SkillStep): number {
  const keyWords = words(label);
  if (keyWords.length === 0) return 0;
  const hay = new Set(words(`${step.title ?? ''} ${step.description ?? ''}`));
  return keyWords.filter((word) => wordHit(word, hay)).length;
}

export function assignOptionArt(
  options: { id: number; text: string; image_url?: string | null }[],
  steps: SkillStep[],
): Map<number, QuizArt> {
  const assigned = new Map<number, QuizArt>();
  const usedUri = new Set<string>();
  const usedLocal = new Set<ImageSource>();
  const usedStep = new Set<number>();

  for (const option of options) {
    const uri = mediaUrl(option.image_url);
    if (!uri || usedUri.has(uri)) continue;
    assigned.set(option.id, { uri });
    usedUri.add(uri);
  }

  const cands: { optionId: number; stepId: number; uri: string; score: number }[] = [];
  for (const option of options) {
    if (assigned.has(option.id)) continue;
    for (const step of steps) {
      const uri = mediaUrl(step.thumbnail_url);
      if (!uri) continue;
      const score = optionStepScore(option.text, step);
      if (score > 0) cands.push({ optionId: option.id, stepId: step.id, uri, score });
    }
  }
  cands.sort((a, b) => b.score - a.score || a.stepId - b.stepId);
  for (const cand of cands) {
    if (assigned.has(cand.optionId) || usedStep.has(cand.stepId) || usedUri.has(cand.uri)) continue;
    assigned.set(cand.optionId, { uri: cand.uri });
    usedStep.add(cand.stepId);
    usedUri.add(cand.uri);
  }

  for (const option of options) {
    if (assigned.has(option.id)) continue;
    const local = localArtFor(option.text);
    if (!local || usedLocal.has(local)) continue;
    assigned.set(option.id, local);
    usedLocal.add(local);
  }

  const leftover: { step: SkillStep; uri: string }[] = [];
  for (const step of steps) {
    const uri = mediaUrl(step.thumbnail_url);
    if (!uri || usedStep.has(step.id) || usedUri.has(uri)) continue;
    leftover.push({ step, uri });
  }
  for (const option of options) {
    if (assigned.has(option.id) || leftover.length === 0) continue;
    let best = 0;
    let bestScore = -1;
    leftover.forEach((row, index) => {
      const score = optionStepScore(option.text, row.step);
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    });
    const pick = leftover.splice(bestScore > 0 ? best : 0, 1)[0];
    if (!pick) continue;
    assigned.set(option.id, { uri: pick.uri });
    usedStep.add(pick.step.id);
    usedUri.add(pick.uri);
  }

  for (const option of options) {
    if (assigned.has(option.id)) continue;
    const fill = FILL.find((art) => !usedLocal.has(art));
    if (!fill) continue;
    assigned.set(option.id, fill);
    usedLocal.add(fill);
  }

  return assigned;
}

export function questionArt(
  question: Pick<GameQuestion, 'text' | 'image_url'>,
  steps: SkillStep[],
  skillThumb?: string | null,
): QuizArt | null {
  const uri = mediaUrl(question.image_url);
  if (uri) return { uri };
  let best: SkillStep | null = null;
  let bestScore = 0;
  for (const step of steps) {
    const score = questionStepScore(question.text ?? '', step);
    if (score > bestScore) {
      bestScore = score;
      best = step;
    }
  }
  const stepUri = bestScore > 0 ? mediaUrl(best?.thumbnail_url) : null;
  if (stepUri) return { uri: stepUri };
  const skill = mediaUrl(skillThumb);
  return skill ? { uri: skill } : null;
}

export function artUri(art: QuizArt | null | undefined): string | null {
  if (!art || typeof art !== 'object' || !('uri' in art) || typeof art.uri !== 'string') return null;
  return art.uri;
}
