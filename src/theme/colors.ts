import { parent } from './tokens';

export const colors = {
  background: parent.color.bg,
  bone: parent.color.bone,
  card: parent.color.surface,
  surface2: parent.color.surface2,
  sunken: parent.color.sunken,
  border: parent.color.border,
  borderStrong: parent.color.border2,
  text: parent.color.ink,
  secondary: parent.color.ink2,
  muted: parent.color.ink3,
  faint: parent.color.tabInactive,
  terracotta: parent.color.accent,
  terracottaSoft: parent.color.accentSoft,
  accentSoft: parent.color.accentSoft,
  gold: parent.color.gold,
  goldSoft: parent.color.goldSoft,
  goldInk: parent.color.goldInk,
  success: parent.color.success,
  successSoft: parent.color.successSoft,
  track: parent.color.track,
  danger: parent.color.danger,
  dangerSoft: parent.color.dangerSoft,
  dangerInk: parent.color.dangerInk,
  overlay: parent.color.overlay,
  keyboard: parent.color.keyboard,
  mint: parent.color.mint,
  sky: parent.color.sky,
  pink: parent.color.pink,
  tile: parent.color.tile,
} as const;

export type Tone =
  | 'peach'
  | 'sage'
  | 'sky'
  | 'butter'
  | 'blush'
  | 'lilac'
  | 'stone'
  | 'red'
  | 'gold'
  | 'green'
  | 'blue'
  | 'pink'
  | 'purple'
  | 'neutral'
  | 'yellow';

export type TonePaint = {
  bg: string;
  hi: string;
  mid: string;
  deep: string;
};

const paint = {
  peach: { bg: '#FCEBDF', hi: '#FFF6EF', mid: '#F2B48C', deep: '#A9481F' },
  sage: { bg: '#E4EEE0', hi: '#F3F8F1', mid: '#A6C69C', deep: '#36643F' },
  sky: { bg: '#E2EEF8', hi: '#F2F8FD', mid: '#9CC2E4', deep: '#285A86' },
  butter: { bg: '#FCF0D2', hi: '#FFF9EA', mid: '#F2C460', deep: '#83560A' },
  blush: { bg: '#F9E4E8', hi: '#FDF3F5', mid: '#EAA0B0', deep: '#953750' },
  lilac: { bg: '#ECE8F7', hi: '#F7F5FC', mid: '#B8ADE2', deep: '#4E419C' },
  stone: { bg: '#EFEBE3', hi: '#F8F6F1', mid: '#D3CABA', deep: '#453E36' },
  red: { bg: '#FBE3DE', hi: '#FEF2EF', mid: '#EE9F8E', deep: '#A3321F' },
} satisfies Record<string, TonePaint>;

const alias: Record<Tone, keyof typeof paint> = {
  peach: 'peach',
  sage: 'sage',
  sky: 'sky',
  butter: 'butter',
  blush: 'blush',
  lilac: 'lilac',
  stone: 'stone',
  red: 'red',
  gold: 'butter',
  yellow: 'butter',
  green: 'sage',
  blue: 'sky',
  pink: 'blush',
  purple: 'lilac',
  neutral: 'stone',
};

export function tonePaint(tone: Tone = 'stone'): TonePaint {
  return paint[alias[tone]];
}

export const tones: Record<Tone, { bg: string; fg: string } & TonePaint> = Object.fromEntries(
  (Object.keys(alias) as Tone[]).map((tone) => {
    const palette = tonePaint(tone);
    return [tone, { ...palette, fg: palette.deep }];
  }),
) as Record<Tone, { bg: string; fg: string } & TonePaint>;
