import { Image, type ImageSource } from 'expo-image';
import { createElement, useState, type ReactNode } from 'react';

export function lessonSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const categoryPictures: Record<string, ImageSource> = {
  'eating-and-mealtimes': require('../../../../assets/optimized/learn/v11-onboarding-ico11-a-meal.webp'),
  'feelings-and-calm': require('../../../../assets/optimized/learn/categories/feelings-and-calm.webp'),
  'getting-dressed': require('../../../../assets/optimized/learn/categories/getting-dressed.webp'),
  'school-mornings': require('../../../../assets/optimized/family/school.webp'),
  'talking-and-asking': require('../../../../assets/optimized/family/lessons.webp'),
  toilet: require('../../../../assets/optimized/learn/categories/toilet.webp'),
  'washing-and-teeth': require('../../../../assets/optimized/learn/categories/washing-and-teeth.webp'),
};

const lessonPictures: Record<string, ImageSource> = {
  'asking-for-a-break': require('../../../../assets/optimized/learn/lessons/asking-for-a-break.webp'),
  'asking-for-help': require('../../../../assets/optimized/day/help.webp'),
  'bath-time': require('../../../../assets/optimized/day/bath.webp'),
  'brushing-my-hair': require('../../../../assets/optimized/learn/lessons/brushing-my-hair.webp'),
  'brushing-teeth': require('../../../../assets/optimized/day/teeth.webp'),
  'coat-and-hat': require('../../../../assets/optimized/learn/lessons/coat-and-hat.webp'),
  'drinking-from-a-cup': require('../../../../assets/optimized/learn/lessons/drinking-from-a-cup.webp'),
  'hands-after-the-toilet': require('../../../../assets/optimized/learn/lessons/hands-after-the-toilet.webp'),
  'knowing-i-need-to-go': require('../../../../assets/optimized/learn/lessons/knowing-i-need-to-go.webp'),
  'loud-sounds': require('../../../../assets/optimized/learn/lessons/loud-sounds.webp'),
  'naming-my-feelings': require('../../../../assets/optimized/learn/lessons/naming-my-feelings.webp'),
  'saying-hello': require('../../../../assets/optimized/learn/lessons/saying-hello.webp'),
  'sitting-at-the-table': require('../../../../assets/optimized/learn/lessons/sitting-at-the-table.webp'),
  'sitting-on-the-toilet': require('../../../../assets/optimized/learn/lessons/sitting-on-the-toilet.webp'),
  'slow-breathing': require('../../../../assets/optimized/learn/lessons/slow-breathing.webp'),
  'socks-and-shoes': require('../../../../assets/optimized/day/shoes.webp'),
  'spoon-and-fork': require('../../../../assets/optimized/learn/lessons/spoon-and-fork.webp'),
  't-shirt-on-and-off': require('../../../../assets/optimized/learn/lessons/t-shirt-on-and-off.webp'),
  'telling-what-i-want': require('../../../../assets/optimized/onboarding/m-pictures.webp'),
  'toilets-away-from-home': require('../../../../assets/optimized/learn/lessons/toilets-away-from-home.webp'),
  'trousers-and-buttons': require('../../../../assets/optimized/learn/lessons/trousers-and-buttons.webp'),
  'trying-a-new-food': require('../../../../assets/optimized/learn/lessons/trying-a-new-food.webp'),
  'washing-hands': require('../../../../assets/optimized/learn/lessons/washing-hands.webp'),
  'washing-my-face': require('../../../../assets/optimized/learn/lessons/washing-my-face.webp'),
  'wiping-and-flushing': require('../../../../assets/optimized/learn/lessons/wiping-and-flushing.webp'),
  'yes-and-no': require('../../../../assets/optimized/learn/lessons/yes-and-no.webp'),
};

export function categoryArt(name: string): ImageSource | null {
  return categoryPictures[lessonSlug(name)] ?? null;
}

export function lessonArt(title: string, categoryName: string): ImageSource | null {
  return lessonPictures[lessonSlug(title)] ?? categoryArt(categoryName);
}

export function LessonMark({
  title,
  categoryName,
  uri,
  size,
  letter,
}: {
  title: string;
  categoryName: string;
  uri?: string | null;
  size: number;
  letter: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const local = lessonArt(title, categoryName);
  if (uri && !failed) {
    return createElement(Image, {
      source: { uri },
      style: { width: size, height: size },
      contentFit: 'contain',
      onError: () => setFailed(true),
    });
  }
  if (local) {
    return createElement(Image, {
      source: local,
      style: { width: size, height: size },
      contentFit: 'contain',
    });
  }
  return letter;
}
