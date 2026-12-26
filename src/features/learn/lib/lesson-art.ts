import { Image, type ImageSource } from 'expo-image';
import { createElement, useState, type ReactNode } from 'react';

export function lessonSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const categoryPictures: Record<string, ImageSource> = {
  'eating-and-mealtimes': require('../../../../assets/images/learn/categories/eating-and-mealtimes.png'),
  'feelings-and-calm': require('../../../../assets/images/learn/categories/feelings-and-calm.png'),
  'getting-dressed': require('../../../../assets/images/learn/categories/getting-dressed.png'),
  'school-mornings': require('../../../../assets/images/learn/categories/school-mornings.png'),
  'talking-and-asking': require('../../../../assets/images/learn/categories/talking-and-asking.png'),
  toilet: require('../../../../assets/images/learn/categories/toilet.png'),
  'washing-and-teeth': require('../../../../assets/images/learn/categories/washing-and-teeth.png'),
};

const lessonPictures: Record<string, ImageSource> = {
  'asking-for-a-break': require('../../../../assets/images/learn/lessons/asking-for-a-break.png'),
  'asking-for-help': require('../../../../assets/images/learn/lessons/asking-for-help.png'),
  'bath-time': require('../../../../assets/images/learn/lessons/bath-time.png'),
  'brushing-my-hair': require('../../../../assets/images/learn/lessons/brushing-my-hair.png'),
  'brushing-teeth': require('../../../../assets/images/learn/lessons/brushing-teeth.png'),
  'coat-and-hat': require('../../../../assets/images/learn/lessons/coat-and-hat.png'),
  'drinking-from-a-cup': require('../../../../assets/images/learn/lessons/drinking-from-a-cup.png'),
  'hands-after-the-toilet': require('../../../../assets/images/learn/lessons/hands-after-the-toilet.png'),
  'knowing-i-need-to-go': require('../../../../assets/images/learn/lessons/knowing-i-need-to-go.png'),
  'loud-sounds': require('../../../../assets/images/learn/lessons/loud-sounds.png'),
  'naming-my-feelings': require('../../../../assets/images/learn/lessons/naming-my-feelings.png'),
  'saying-hello': require('../../../../assets/images/learn/lessons/saying-hello.png'),
  'sitting-at-the-table': require('../../../../assets/images/learn/lessons/sitting-at-the-table.png'),
  'sitting-on-the-toilet': require('../../../../assets/images/learn/lessons/sitting-on-the-toilet.png'),
  'slow-breathing': require('../../../../assets/images/learn/lessons/slow-breathing.png'),
  'socks-and-shoes': require('../../../../assets/images/learn/lessons/socks-and-shoes.png'),
  'spoon-and-fork': require('../../../../assets/images/learn/lessons/spoon-and-fork.png'),
  't-shirt-on-and-off': require('../../../../assets/images/learn/lessons/t-shirt-on-and-off.png'),
  'telling-what-i-want': require('../../../../assets/images/learn/lessons/telling-what-i-want.png'),
  'toilets-away-from-home': require('../../../../assets/images/learn/lessons/toilets-away-from-home.png'),
  'trousers-and-buttons': require('../../../../assets/images/learn/lessons/trousers-and-buttons.png'),
  'trying-a-new-food': require('../../../../assets/images/learn/lessons/trying-a-new-food.png'),
  'washing-hands': require('../../../../assets/images/learn/lessons/washing-hands.png'),
  'washing-my-face': require('../../../../assets/images/learn/lessons/washing-my-face.png'),
  'wiping-and-flushing': require('../../../../assets/images/learn/lessons/wiping-and-flushing.png'),
  'yes-and-no': require('../../../../assets/images/learn/lessons/yes-and-no.png'),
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
