import type { ImageSource } from 'expo-image';

export const careArt = {
  passport: require('../../../../assets/images/care/passport.png') as ImageSource,
  medicine: require('../../../../assets/images/care/medicine.png') as ImageSource,
  lifebuoy: require('../../../../assets/images/care/lifebuoy.png') as ImageSource,
  snack: require('../../../../assets/images/care/snack.png') as ImageSource,
  folder: require('../../../../assets/images/care/folder.png') as ImageSource,
  note: require('../../../../assets/images/care/note.png') as ImageSource,
  journey: require('../../../../assets/images/care/journey.png') as ImageSource,
  shield: require('../../../../assets/images/care/shield.png') as ImageSource,
  quiet: require('../../../../assets/images/day/quiet.png') as ImageSource,
  speech: require('../../../../assets/images/day/speech.png') as ImageSource,
  words: require('../../../../assets/images/onboarding/m-words.png') as ImageSource,
  pictures: require('../../../../assets/images/onboarding/m-pictures.png') as ImageSource,
  sentences: require('../../../../assets/images/onboarding/m-sentences.png') as ImageSource,
} as const;

const loveArt: Record<string, ImageSource> = {
  dinosaurs: require('../../../../assets/images/onboarding/l-dino.png') as ImageSource,
  trains: require('../../../../assets/images/onboarding/l-train.png') as ImageSource,
  bubbles: require('../../../../assets/images/onboarding/l-bubbles.png') as ImageSource,
  music: require('../../../../assets/images/onboarding/l-music.png') as ImageSource,
  cars: require('../../../../assets/images/onboarding/l-cars.png') as ImageSource,
  animals: require('../../../../assets/images/onboarding/l-animals.png') as ImageSource,
  stories: require('../../../../assets/images/onboarding/l-stories.png') as ImageSource,
  drawing: require('../../../../assets/images/onboarding/l-drawing.png') as ImageSource,
  puzzles: require('../../../../assets/images/onboarding/l-puzzles.png') as ImageSource,
  water: require('../../../../assets/images/onboarding/l-water.png') as ImageSource,
};

export function loveArtFor(label: string): ImageSource {
  const key = label.trim().toLowerCase();
  return loveArt[key] ?? loveArt[key.split(/\s+/)[0] ?? ''] ?? careArt.snack;
}
