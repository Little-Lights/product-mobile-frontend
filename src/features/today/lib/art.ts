import type { ImageSource } from 'expo-image';

import { parent } from '@/theme/tokens';

const tiles = {
  teeth: { source: require('../../../../assets/optimized/day/teeth.webp') as ImageSource, fill: parent.tile.peach },
  shoes: { source: require('../../../../assets/optimized/day/shoes.webp') as ImageSource, fill: parent.tile.butter },
  swim: { source: require('../../../../assets/optimized/day/swim.webp') as ImageSource, fill: parent.tile.sky },
  bath: { source: require('../../../../assets/optimized/day/bath.webp') as ImageSource, fill: parent.tile.sky },
  play: { source: require('../../../../assets/optimized/day/play.webp') as ImageSource, fill: parent.tile.paper },
  speech: { source: require('../../../../assets/optimized/day/speech.webp') as ImageSource, fill: parent.tile.peach },
  pin: { source: require('../../../../assets/optimized/day/pin.webp') as ImageSource, fill: parent.tile.peach },
  quiet: { source: require('../../../../assets/optimized/day/quiet.webp') as ImageSource, fill: parent.tile.paper },
  calendar: { source: require('../../../../assets/optimized/day/calendar.webp') as ImageSource, fill: parent.tile.paper },
} as const;

export const weekArt = {
  calendar: tiles.calendar.source,
  pin: tiles.pin.source,
  quiet: tiles.quiet.source,
};

const steps: Record<string, ImageSource> = {
  step1: require('../../../../assets/images/day/step1.jpg') as ImageSource,
  step4: require('../../../../assets/images/day/step4.jpg') as ImageSource,
};

export const helpArt = require('../../../../assets/optimized/day/help.webp') as ImageSource;

export const helpChoiceArt = {
  self: require('../../../../assets/optimized/day/help-self.webp') as ImageSource,
  little: require('../../../../assets/optimized/day/help-little.webp') as ImageSource,
  together: require('../../../../assets/optimized/day/help-together.webp') as ImageSource,
  notToday: require('../../../../assets/optimized/day/help-nottoday.webp') as ImageSource,
} as const;
export const coinArt = require('../../../../assets/optimized/day/coin.webp') as ImageSource;
export const sproutArt = require('../../../../assets/optimized/day/sprout.webp') as ImageSource;
export const starterArt = {
  lessons: { source: require('../../../../assets/optimized/day/lessons-play.webp') as ImageSource, fill: '#ECE8F5' },
  routine: { source: require('../../../../assets/optimized/add/steps.webp') as ImageSource, fill: parent.tile.peach },
  visit: { source: require('../../../../assets/optimized/add/doctor.webp') as ImageSource, fill: parent.tile.sky },
} as const;

type Tile = { source: ImageSource | null; fill: string };

export function itemArt(icon: string | null | undefined): Tile {
  const key = (icon ?? '').toLowerCase();
  if (key.includes('teeth')) return tiles.teeth;
  if (key.includes('shoe')) return tiles.shoes;
  if (key.includes('swim')) return tiles.swim;
  if (key.includes('bath')) return tiles.bath;
  if (key.includes('play') || key.includes('lesson')) return tiles.play;
  if (key.includes('speech') || key.includes('talk')) return tiles.speech;
  if (key.includes('quiet') || key.includes('ear')) return tiles.quiet;
  if (key.includes('pin') || key.includes('map')) return tiles.pin;
  if (key.includes('calendar')) return tiles.calendar;
  if (key.includes('step') || key === 'routine') return starterArt.routine;
  return { source: null, fill: parent.tile.peach };
}

export function stepArt(pic: string | null | undefined): ImageSource | null {
  if (!pic) return null;
  const key = pic.toLowerCase().replace(/\.(jpg|jpeg|png|webp)$/, '');
  return steps[key] ?? null;
}
