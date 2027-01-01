import type { ImageSource } from 'expo-image';

export const careArt = {
  passport: require('../../../../assets/optimized/care/passport.webp') as ImageSource,
  medicine: require('../../../../assets/optimized/care/medicine.webp') as ImageSource,
  lifebuoy: require('../../../../assets/optimized/care/lifebuoy.webp') as ImageSource,
  snack: require('../../../../assets/optimized/care/snack.webp') as ImageSource,
  folder: require('../../../../assets/optimized/ico-folder.webp') as ImageSource,
  note: require('../../../../assets/optimized/add/note.webp') as ImageSource,
  journey: require('../../../../assets/optimized/care/journey.webp') as ImageSource,
  shield: require('../../../../assets/optimized/care/shield.webp') as ImageSource,
  quiet: require('../../../../assets/optimized/day/quiet.webp') as ImageSource,
  speech: require('../../../../assets/optimized/day/speech.webp') as ImageSource,
  words: require('../../../../assets/optimized/onboarding/m-words.webp') as ImageSource,
  pictures: require('../../../../assets/optimized/onboarding/m-pictures.webp') as ImageSource,
  sentences: require('../../../../assets/optimized/onboarding/m-sentences.webp') as ImageSource,
} as const;

const loveArt: Record<string, ImageSource> = {
  dinosaurs: require('../../../../assets/optimized/onboarding/l-dino.webp') as ImageSource,
  trains: require('../../../../assets/optimized/onboarding/l-train.webp') as ImageSource,
  bubbles: require('../../../../assets/optimized/onboarding/l-bubbles.webp') as ImageSource,
  music: require('../../../../assets/optimized/onboarding/l-music.webp') as ImageSource,
  cars: require('../../../../assets/optimized/onboarding/l-cars.webp') as ImageSource,
  animals: require('../../../../assets/optimized/onboarding/l-animals.webp') as ImageSource,
  stories: require('../../../../assets/optimized/onboarding/l-stories.webp') as ImageSource,
  drawing: require('../../../../assets/optimized/onboarding/l-drawing.webp') as ImageSource,
  puzzles: require('../../../../assets/optimized/onboarding/l-puzzles.webp') as ImageSource,
  water: require('../../../../assets/optimized/onboarding/l-water.webp') as ImageSource,
};

export function loveArtFor(label: string): ImageSource {
  const key = label.trim().toLowerCase();
  return loveArt[key] ?? loveArt[key.split(/\s+/)[0] ?? ''] ?? careArt.snack;
}
