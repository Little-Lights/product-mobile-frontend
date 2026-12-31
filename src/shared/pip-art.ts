import type { ImageSource } from 'expo-image';

export const sprite = {
  sleepy: require('../../assets/images/pip-art/sp/p-sleepy.png') as ImageSource,
  brush: require('../../assets/images/pip-art/sp/toothbrush.png') as ImageSource,
  book: require('../../assets/images/pip-art/sp/o-book.png') as ImageSource,
  happy: require('../../assets/images/pip-art/sp/f-happy.png') as ImageSource,
  sad: require('../../assets/images/pip-art/sp/f-sad.png') as ImageSource,
  cross: require('../../assets/images/pip-art/sp/f-cross.png') as ImageSource,
  worried: require('../../assets/images/pip-art/sp/f-worried.png') as ImageSource,
  tired: require('../../assets/images/pip-art/sp/f-tired.png') as ImageSource,
  excited: require('../../assets/images/pip-art/sp/f-excited.png') as ImageSource,
  help: require('../../assets/images/pip-art/sp/v-help.png') as ImageSource,
  break: require('../../assets/images/pip-art/sp/v-break.png') as ImageSource,
  loud: require('../../assets/images/pip-art/sp/v-loud.png') as ImageSource,
  hungry: require('../../assets/images/pip-art/sp/v-hungry.png') as ImageSource,
  toilet: require('../../assets/images/pip-art/sp/toilet.png') as ImageSource,
  water: require('../../assets/images/pip-art/sp/water.png') as ImageSource,
  raincoat: require('../../assets/images/pip-art/sp/g-raincoat.png') as ImageSource,
  boots: require('../../assets/images/pip-art/sp/g-boots.png') as ImageSource,
  sunglasses: require('../../assets/images/pip-art/sp/g-sunglasses.png') as ImageSource,
  sandals: require('../../assets/images/pip-art/sp/g-sandals.png') as ImageSource,
  apple: require('../../assets/images/pip-art/sp/n-apple.png') as ImageSource,
  crackers: require('../../assets/images/pip-art/sp/n-crackers.png') as ImageSource,
  yogurt: require('../../assets/images/pip-art/sp/n-yogurt.png') as ImageSource,
  banana: require('../../assets/images/pip-art/sp/n-banana.png') as ImageSource,
  flower: require('../../assets/images/pip-art/sp/m-flower.png') as ImageSource,
  star: require('../../assets/images/pip-art/sp/s-star.png') as ImageSource,
  muffs: require('../../assets/images/pip-art/sp/s-earmuffs.png') as ImageSource,
  bath: require('../../assets/images/pip-art/sp/bath.png') as ImageSource,
  cereal: require('../../assets/images/pip-art/sp/cereal.png') as ImageSource,
  shirt: require('../../assets/images/pip-art/sp/o-tshirt.png') as ImageSource,
  soap: require('../../assets/images/pip-art/sp/soap.png') as ImageSource,
  sneakers: require('../../assets/images/pip-art/sp/sneakers.png') as ImageSource,
  backpack: require('../../assets/images/pip-art/sp/backpack.png') as ImageSource,
} as const;

export const photo = {
  breathe: require('../../assets/images/pip-art/img/calm-breathe.jpg') as ImageSource,
} as const;

export type SpriteName = keyof typeof sprite;
