import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { Text as AppText } from '@/theme/text';

// Body line height clips large letterforms, especially descenders on Android.
export function Text({ style, ...props }: ComponentProps<typeof AppText>) {
  const flat = StyleSheet.flatten(style);
  if (!flat?.fontSize || flat.lineHeight) return <AppText {...props} style={style} />;
  return <AppText {...props} style={[style, { lineHeight: Math.ceil(flat.fontSize * 1.28) }]} />;
}
