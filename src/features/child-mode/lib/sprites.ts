import type { ImageSource } from 'expo-image';

export const sprite = {
  jump: require('../../../../assets/images/kid/sp/p-jump.png') as ImageSource,
  point: require('../../../../assets/images/kid/sp/p-point.png') as ImageSource,
  sleepy: require('../../../../assets/images/kid/sp/p-sleepy.png') as ImageSource,
  brush: require('../../../../assets/images/kid/sp/toothbrush.png') as ImageSource,
  coin: require('../../../../assets/images/kid/sp/coin.png') as ImageSource,
  hut: require('../../../../assets/images/kid/sp/o-hut.png') as ImageSource,
  book: require('../../../../assets/images/kid/sp/o-book.png') as ImageSource,
  trike: require('../../../../assets/images/kid/sp/r-trike.png') as ImageSource,
  happy: require('../../../../assets/images/kid/sp/f-happy.png') as ImageSource,
  sad: require('../../../../assets/images/kid/sp/f-sad.png') as ImageSource,
  cross: require('../../../../assets/images/kid/sp/f-cross.png') as ImageSource,
  worried: require('../../../../assets/images/kid/sp/f-worried.png') as ImageSource,
  tired: require('../../../../assets/images/kid/sp/f-tired.png') as ImageSource,
  excited: require('../../../../assets/images/kid/sp/f-excited.png') as ImageSource,
  help: require('../../../../assets/images/kid/sp/v-help.png') as ImageSource,
  break: require('../../../../assets/images/kid/sp/v-break.png') as ImageSource,
  loud: require('../../../../assets/images/kid/sp/v-loud.png') as ImageSource,
  hungry: require('../../../../assets/images/kid/sp/v-hungry.png') as ImageSource,
  toilet: require('../../../../assets/images/kid/sp/toilet.png') as ImageSource,
  water: require('../../../../assets/images/kid/sp/water.png') as ImageSource,
  raincoat: require('../../../../assets/images/kid/sp/g-raincoat.png') as ImageSource,
  boots: require('../../../../assets/images/kid/sp/g-boots.png') as ImageSource,
  sunglasses: require('../../../../assets/images/kid/sp/g-sunglasses.png') as ImageSource,
  sandals: require('../../../../assets/images/kid/sp/g-sandals.png') as ImageSource,
  apple: require('../../../../assets/images/kid/sp/n-apple.png') as ImageSource,
  crackers: require('../../../../assets/images/kid/sp/n-crackers.png') as ImageSource,
  yogurt: require('../../../../assets/images/kid/sp/n-yogurt.png') as ImageSource,
  banana: require('../../../../assets/images/kid/sp/n-banana.png') as ImageSource,
  flower: require('../../../../assets/images/kid/sp/m-flower.png') as ImageSource,
  star: require('../../../../assets/images/kid/sp/s-star.png') as ImageSource,
  muffs: require('../../../../assets/images/kid/sp/s-earmuffs.png') as ImageSource,
  bath: require('../../../../assets/images/kid/sp/bath.png') as ImageSource,
  cereal: require('../../../../assets/images/kid/sp/cereal.png') as ImageSource,
  shirt: require('../../../../assets/images/kid/sp/o-tshirt.png') as ImageSource,
  soap: require('../../../../assets/images/kid/sp/soap.png') as ImageSource,
  story: require('../../../../assets/images/kid/sp/storybook.png') as ImageSource,
  sneakers: require('../../../../assets/images/kid/sp/sneakers.png') as ImageSource,
  backpack: require('../../../../assets/images/kid/sp/backpack.png') as ImageSource,
  coinPip: require('../../../../assets/images/kid/sp/p-coin.png') as ImageSource,
  pipHat: require('../../../../assets/images/kid/sp/pip-hat.png') as ImageSource,
  pipMuffs: require('../../../../assets/images/kid/sp/pip-muffs.png') as ImageSource,
  jar: require('../../../../assets/images/kid/jar.png') as ImageSource,
} as const;

/** Pip's shop catalogue art, keyed by the item_id the backend sends (utils/shop.py). */
export const shopArt: Record<string, ImageSource> = {
  's-star': require('../../../../assets/images/kid/sp/s-star.png') as ImageSource,
  's-rainhat': require('../../../../assets/images/kid/sp/s-rainhat.png') as ImageSource,
  's-earmuffs': require('../../../../assets/images/kid/sp/s-earmuffs.png') as ImageSource,
  's-bunting': require('../../../../assets/images/kid/sp/s-bunting.png') as ImageSource,
  's-rug': require('../../../../assets/images/kid/sp/s-rug.png') as ImageSource,
  's-plant': require('../../../../assets/images/kid/sp/s-plant.png') as ImageSource,
};

/** Reward art, keyed by rewards.pic. */
export const rewardArt: Record<string, ImageSource> = {
  'r-park': require('../../../../assets/images/rewards/r-park.png') as ImageSource,
  'r-story': require('../../../../assets/images/rewards/r-story.png') as ImageSource,
  'r-cookies': require('../../../../assets/images/rewards/r-cookies.png') as ImageSource,
  'r-trike': require('../../../../assets/images/rewards/r-trike.png') as ImageSource,
};

export const photo = {
  wash1: require('../../../../assets/images/kid/img/wash-1.jpg') as ImageSource,
  wash2: require('../../../../assets/images/kid/img/wash-2.jpg') as ImageSource,
  wash3: require('../../../../assets/images/kid/img/wash-3.jpg') as ImageSource,
  wash4: require('../../../../assets/images/kid/img/wash-4.jpg') as ImageSource,
  rain: require('../../../../assets/images/kid/img/rain-pip.jpg') as ImageSource,
  dressed: require('../../../../assets/images/kid/img/rain-dressed.jpg') as ImageSource,
  breathe: require('../../../../assets/images/kid/img/calm-breathe.jpg') as ImageSource,
} as const;

export type SpriteName = keyof typeof sprite;
