import type { ImageSource } from 'expo-image';

export const sprite = {
  sleepy: require('../../assets/optimized/pip-art/sp/p-sleepy.webp') as ImageSource,
  brush: require('../../assets/optimized/pip-art/sp/toothbrush.webp') as ImageSource,
  book: require('../../assets/optimized/pip-art/sp/o-book.webp') as ImageSource,
  happy: require('../../assets/optimized/pip-art/sp/f-happy.webp') as ImageSource,
  sad: require('../../assets/optimized/pip-art/sp/f-sad.webp') as ImageSource,
  cross: require('../../assets/optimized/pip-art/sp/f-cross.webp') as ImageSource,
  worried: require('../../assets/optimized/pip-art/sp/f-worried.webp') as ImageSource,
  tired: require('../../assets/optimized/pip-art/sp/f-tired.webp') as ImageSource,
  excited: require('../../assets/optimized/pip-art/sp/f-excited.webp') as ImageSource,
  help: require('../../assets/optimized/pip-art/sp/v-help.webp') as ImageSource,
  break: require('../../assets/optimized/pip-art/sp/v-break.webp') as ImageSource,
  loud: require('../../assets/optimized/pip-art/sp/v-loud.webp') as ImageSource,
  hungry: require('../../assets/optimized/pip-art/sp/v-hungry.webp') as ImageSource,
  toilet: require('../../assets/optimized/pip-art/sp/toilet.webp') as ImageSource,
  water: require('../../assets/optimized/pip-art/sp/water.webp') as ImageSource,
  raincoat: require('../../assets/optimized/pip-art/sp/g-raincoat.webp') as ImageSource,
  boots: require('../../assets/optimized/pip-art/sp/g-boots.webp') as ImageSource,
  sunglasses: require('../../assets/optimized/pip-art/sp/g-sunglasses.webp') as ImageSource,
  sandals: require('../../assets/optimized/pip-art/sp/g-sandals.webp') as ImageSource,
  apple: require('../../assets/optimized/pip-art/sp/n-apple.webp') as ImageSource,
  crackers: require('../../assets/optimized/pip-art/sp/n-crackers.webp') as ImageSource,
  yogurt: require('../../assets/optimized/pip-art/sp/n-yogurt.webp') as ImageSource,
  banana: require('../../assets/optimized/pip-art/sp/n-banana.webp') as ImageSource,
  flower: require('../../assets/optimized/pip-art/sp/m-flower.webp') as ImageSource,
  star: require('../../assets/optimized/pip-art/sp/s-star.webp') as ImageSource,
  muffs: require('../../assets/optimized/pip-art/sp/s-earmuffs.webp') as ImageSource,
  bath: require('../../assets/optimized/pip-art/sp/bath.webp') as ImageSource,
  cereal: require('../../assets/optimized/pip-art/sp/cereal.webp') as ImageSource,
  shirt: require('../../assets/optimized/pip-art/sp/o-tshirt.webp') as ImageSource,
  soap: require('../../assets/optimized/pip-art/sp/soap.webp') as ImageSource,
  sneakers: require('../../assets/optimized/pip-art/sp/sneakers.webp') as ImageSource,
  backpack: require('../../assets/optimized/pip-art/sp/backpack.webp') as ImageSource,
} as const;

export const photo = {
  breathe: require('../../assets/images/pip-art/img/calm-breathe.jpg') as ImageSource,
} as const;

export type SpriteName = keyof typeof sprite;
