import type { ImageSource } from 'expo-image';

const BACKGROUNDS: Record<string, ImageSource> = {
  maths: require('../../../../assets/images/games/bg-orchard.jpg') as ImageSource,
  'reading-letters': require('../../../../assets/images/games/bg-meadow.jpg') as ImageSource,
  'shapes-space': require('../../../../assets/images/games/bg-garden.jpg') as ImageSource,
  'thinking-creative': require('../../../../assets/images/games/bg-meadow.jpg') as ImageSource,
  'picture-world': require('../../../../assets/images/games/bg-meadow.jpg') as ImageSource,
};

export const calmBackground = require('../../../../assets/images/games/bg-calm.jpg') as ImageSource;
export const pandaCalmArt = require('../../../../assets/optimized/games/panda-calm.webp') as ImageSource;

export function topicBackground(topicSlug: string | null | undefined): ImageSource {
  return (topicSlug && BACKGROUNDS[topicSlug]) || BACKGROUNDS.maths;
}
