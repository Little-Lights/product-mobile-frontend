import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';

import { IconButton } from '@/components/ui/top-bar';
import { leave } from '@/features/auth/lib/auth-helpers';
import { Text } from '@/theme/text';
import { breakpoints, fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const HERO_DESIGN_WIDTH = 390;
const HERO_MAX_WIDTH = breakpoints.columns.onboarding;

/** Scale the 390-wide house to the auth column, not the full desktop window. */
export function houseScale(width: number, scale = 1): number {
  const basis = Math.min(width, HERO_MAX_WIDTH);
  return Math.max(1, basis / HERO_DESIGN_WIDTH) * scale;
}

export function houseBand(height: number, width: number, scale = 1): number {
  return height * houseScale(width, scale);
}

export function Paper({ children, warm }: { children: ReactNode; warm?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg }}>
      <LinearGradient
        colors={
          warm
            ? ['#F7E4C4', '#F7E4C4', '#F4E8D6']
            : ['#F6E2C2', '#F7E6CB', '#F6EEE2', parent.color.bg]
        }
        locations={warm ? [0, 0.55, 1] : [0, 0.24, 0.5, 0.83]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {children}
    </View>
  );
}

/** Cropped house hero used on auth screens (sizes follow the 390-wide design). */
export function House({
  height,
  left = 0,
  top,
  w = 390,
  h = 520,
  fade,
  fadeTo = '#F7E4C4',
  fadeStop = 1,
  scale = 1,
}: {
  height: number;
  left?: number;
  top: number;
  w?: number;
  h?: number;
  fade: number;
  fadeTo?: string;
  fadeStop?: number;
  scale?: number;
}) {
  const layout = useLayout();
  const k = houseScale(layout.width, scale);
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, height: height * k, overflow: 'hidden', zIndex: 0 }}>
      <Image
        source={require('../../../../assets/images/hero-house.jpg')}
        style={{
          position: 'absolute',
          left: left * k + (layout.width - HERO_DESIGN_WIDTH * k) / 2,
          top: top * k,
          width: w * k,
          height: h * k,
        }}
        contentFit="cover"
        contentPosition="center"
      />
      <LinearGradient
        colors={['rgba(247,228,196,0)', fadeTo]}
        locations={[0, fadeStop]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: fade * k }}
      />
    </View>
  );
}

export function AuthBody({
  band,
  title,
  sub,
  children,
  footer,
  onBack,
  gap = 26,
  bareFooter = false,
}: {
  band: number;
  title: string;
  sub?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
  gap?: number;
  bareFooter?: boolean;
}) {
  const layout = useLayout();
  const router = useRouter();
  const short = band < 150;
  const hero = houseBand(band, layout.width);
  return (
    <View style={{ flex: 1 }}>
      <House height={band} top={-62} fade={88} fadeTo="#F7E6CB" />
      <KeyboardAwareScrollView
        bottomOffset={110}
        keyboardShouldPersistTaps="handled"
        style={{ zIndex: 1 }}
        contentContainerStyle={{
          paddingTop: layout.insets.top + 7,
          paddingHorizontal: layout.pad,
          paddingBottom: 24,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        }}>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
          <IconButton name="back-chevron-left" label="Back" onPress={onBack ?? (() => leave(router))} />
        </View>
        <View style={{ height: short ? 8 : Math.max(8, hero - 114) }} />
        {title ? (
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 14,
              fontFamily: fontFamily.geist600,
              fontSize: layout.width < 360 ? 27 : 30,
              lineHeight: 36,
              letterSpacing: -1,
              color: parent.color.ink,
            }}>
            {title}
          </Text>
        ) : null}
        {sub ? (
          typeof sub === 'string' ? (
            <Text
              style={{
                fontFamily: fontFamily.geist400,
                fontSize: 16,
                lineHeight: 23,
                letterSpacing: -0.1,
                color: parent.color.ink2,
                marginTop: 8,
              }}>
              {sub}
            </Text>
          ) : (
            <View style={{ marginTop: 8 }}>{sub}</View>
          )
        ) : null}
        <View style={{ marginTop: gap }}>{children}</View>
      </KeyboardAwareScrollView>
      {footer ? (
        bareFooter ? (
          footer
        ) : (
        <KeyboardStickyView offset={{ closed: 0, opened: 12 }} style={{ zIndex: 1 }}>
          <View
            style={{
              paddingHorizontal: layout.pad,
              paddingTop: 8,
              paddingBottom: Math.max(layout.insets.bottom, 12),
              maxWidth: 480,
              width: '100%',
              alignSelf: 'center',
            }}>
            {footer}
          </View>
        </KeyboardStickyView>
        )
      ) : null}
    </View>
  );
}
