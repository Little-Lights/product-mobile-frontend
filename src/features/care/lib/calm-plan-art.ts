import type { ImageSource } from 'expo-image';

import { careArt } from '@/features/care/lib/art';
import { photo, sprite } from '@/features/child-mode/lib/sprites';

export function helpArt(icon?: string, title?: string): ImageSource {
  const key = `${icon ?? ''} ${title ?? ''}`.toLowerCase();
  if (key.includes('muff') || key.includes('ear')) return sprite.muffs;
  if (key.includes('quiet') || key.includes('corner') || key.includes('cosy')) return careArt.quiet;
  if (key.includes('breath') || key.includes('breathe')) return photo.breathe;
  return careArt.lifebuoy;
}

export function isBreathHelp(icon?: string, title?: string): boolean {
  const key = `${icon ?? ''} ${title ?? ''}`.toLowerCase();
  return key.includes('breath') || key.includes('breathe');
}
