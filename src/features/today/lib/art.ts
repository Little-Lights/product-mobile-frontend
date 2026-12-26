import type { ImageSource } from 'expo-image';

import { parent } from '@/theme/tokens';

const tiles = {
  teeth: { source: require('../../../../assets/images/day/teeth.png') as ImageSource, fill: parent.tile.peach },
  shoes: { source: require('../../../../assets/images/day/shoes.png') as ImageSource, fill: parent.tile.butter },
  swim: { source: require('../../../../assets/images/day/swim.png') as ImageSource, fill: parent.tile.sky },
  bath: { source: require('../../../../assets/images/day/bath.png') as ImageSource, fill: parent.tile.sky },
  play: { source: require('../../../../assets/images/day/play.png') as ImageSource, fill: parent.tile.paper },
  speech: { source: require('../../../../assets/images/day/speech.png') as ImageSource, fill: parent.tile.peach },
  pin: { source: require('../../../../assets/images/day/pin.png') as ImageSource, fill: parent.tile.peach },
  quiet: { source: require('../../../../assets/images/day/quiet.png') as ImageSource, fill: parent.tile.paper },
  calendar: { source: require('../../../../assets/images/day/calendar.png') as ImageSource, fill: parent.tile.paper },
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

export const helpArt = require('../../../../assets/images/day/help.png') as ImageSource;

export const helpChoiceArt = {
  self: require('../../../../assets/images/day/help-self.png') as ImageSource,
  little: require('../../../../assets/images/day/help-little.png') as ImageSource,
  together: require('../../../../assets/images/day/help-together.png') as ImageSource,
  notToday: require('../../../../assets/images/day/help-nottoday.png') as ImageSource,
} as const;
export const coinArt = require('../../../../assets/images/day/coin.png') as ImageSource;
export const sproutArt = require('../../../../assets/images/day/sprout.png') as ImageSource;
export const starterArt = {
  lessons: { source: require('../../../../assets/images/day/lessons-play.png') as ImageSource, fill: '#ECE8F5' },
  routine: { source: require('../../../../assets/images/day/steps.png') as ImageSource, fill: parent.tile.peach },
  visit: { source: require('../../../../assets/images/day/doctor.png') as ImageSource, fill: parent.tile.sky },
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
