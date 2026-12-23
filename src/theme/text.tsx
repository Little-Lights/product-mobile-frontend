import { Platform, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { fontFamily, geist, parent } from './tokens';

type Variant = keyof typeof parent.type;

const scaleCap: Record<Variant, number> = {
  display: 1.2,
  title: 1.2,
  titleM: 1.2,
  h3: 1.2,
  t1: 1.2,
  body: 1.3,
  onbSub: 1.3,
  t2: 1.3,
  small: 1.3,
  field: 1.3,
  label: 1.2,
  overline: 1.1,
  button: 1.2,
  buttonSm: 1.2,
  buttonXs: 1.2,
  chip: 1,
  onbChip: 1,
  otp: 1,
  tabLabel: 1,
  toast: 1.2,
  serifWord: 1.2,
};

function ink(name?: string) {
  if (name && name in parent.color) {
    return parent.color[name as keyof typeof parent.color] as string;
  }
  return parent.color.ink;
}

export function typeStyle(variant: Variant): TextStyle {
  const spec = parent.type[variant] as {
    size?: number;
    line?: number;
    weight?: '400' | '500' | '600' | '700' | '800';
    tracking?: number;
    color?: string;
    uppercase?: boolean;
    family?: string;
  };
  const size = spec.size ?? 16;
  return {
    ...(spec.family === fontFamily.serifItalic
      ? { fontFamily: fontFamily.serifItalic }
      : geist(spec.weight ?? '400')),
    fontSize: size,
    lineHeight: spec.line ?? Math.round(size * 1.25),
    letterSpacing: spec.tracking ?? 0,
    color: ink(spec.color),
    textTransform: spec.uppercase ? 'uppercase' : 'none',
    ...(Platform.OS === 'android'
      ? { includeFontPadding: false, textAlignVertical: 'center' as const }
      : null),
  };
}

type Props = TextProps & {
  variant?: Variant;
};

export function Text({ variant = 'body', style, ...rest }: Props) {
  return (
    <RNText maxFontSizeMultiplier={scaleCap[variant]} style={[typeStyle(variant), style]} {...rest} />
  );
}
