import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { CoinJar } from '@/features/child-mode/components/jar';
import { useJar } from '@/queries/use-coins';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { useKidScale, useLayout } from '@/theme/useLayout';
import { setAutoReadAloud, speak } from '@/features/child-mode/lib/speech';
import { isPastBedtime, useSpacePrefs } from '@/features/profile/stores/space-store';
import { sprite } from '@/features/child-mode/lib/sprites';

export const kidInk = '#2E2925';
export const kidInk2 = '#867B70';
export const kidInk3 = '#B3A99D';
export const kidAcc = '#EC6A4C';
export const kidLine = '#EEE6DA';
export const kidPlain = '#FBF7F2';

type Scale = { px: (value: number) => number; calm: boolean };
const ScaleContext = createContext<Scale>({ px: (value) => value, calm: false });

export function useCalmMode() {
  return useContext(ScaleContext).calm;
}

export function usePx() {
  return useContext(ScaleContext).px;
}

type Tone = 'morning' | 'midday' | 'evening' | 'plain' | 'warm' | 'night' | 'feel' | 'breathe' | 'play';

const fills: Record<Tone, readonly [string, string, string]> = {
  morning: ['#FCEEDD', '#FBF5EE', '#FBF7F2'],
  midday: ['#E6F0EA', '#F4F7F3', '#F8F8F5'],
  evening: ['#EAE4F3', '#F4F1F8', '#F7F5F9'],
  plain: [kidPlain, kidPlain, kidPlain],
  warm: ['#FFF0D3', '#FBF6EF', '#FBF6EF'],
  night: ['#E4DEF2', '#EFEBF7', '#F5F3F9'],
  feel: ['#F1EDF8', '#F7F4F1', kidPlain],
  breathe: ['#E7F0FA', '#F4F7FB', '#FBF7F2'],
  play: ['#EDE8FF', '#F6F1FF', '#FFF9F1'],
};

export function ChildOnly({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session.ready && !session.childMode) router.replace('/(tabs)/today' as Href);
  }, [router, session.childMode, session.ready]);
  if (!session.ready || !session.childMode) return <View style={{ flex: 1, backgroundColor: kidPlain }} />;
  return children;
}

export function KidScreen({
  bg = 'plain',
  left,
  center,
  right,
  children,
  foot,
  scroll = false,
  start = false,
}: {
  bg?: Tone;
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
  scroll?: boolean;
  start?: boolean;
}) {
  const layout = useLayout();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const { space } = useSpacePrefs(childId);
  useEffect(() => {
    setAutoReadAloud(space.aloud);
  }, [space.aloud]);
  const sleeping = isPastBedtime(space.sleepLabel);
  const scale = useKidScale();
  const px = (value: number) => Math.round(value * scale);
  const column = Math.min(layout.width - px(28), Math.round(346 * scale));
  const colors = sleeping ? fills.night : space.calm ? (['#F7F3EC', '#F4EFE6', '#EFE9DF'] as const) : fills[bg];
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1, width: '100%' }}
      contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: start ? 'flex-start' : 'center', paddingBottom: 8 }}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: start ? 'flex-start' : 'center' }}>{children}</View>
  );
  return (
    <ChildOnly>
      <ScaleContext.Provider value={{ px, calm: space.calm }}>
        <View style={{ flex: 1 }}>
          <LinearGradient colors={[colors[0], colors[1], colors[2]]} locations={[0, 0.38, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <View
            style={{
              flex: 1,
              width: column,
              alignSelf: 'center',
              paddingTop: layout.insets.top + 6,
              paddingBottom: Math.max(layout.insets.bottom, 12),
            }}>
            {sleeping ? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: px(16) }}>
                <Image source={sprite.sleepy} style={{ width: px(180), height: px(180) }} contentFit="contain" />
                <KidDisplay size={34}>Pip is sleeping</KidDisplay>
                <View style={{ height: px(10) }} />
                <KidBody size={19}>Goodnight! Pip wakes up at 6:00 am.</KidBody>
                <View style={{ height: px(28) }} />
                <KidLock />
              </View>
            ) : (
              <>
                <View style={{ minHeight: px(68), flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ minWidth: px(64), flexDirection: 'row', alignItems: 'center' }}>{left}</View>
                  <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 6 }}>{center}</View>
                  <View style={{ minWidth: px(64), flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>{right}</View>
                </View>
                {body}
                {foot ? <View style={{ width: '100%', gap: px(10), paddingTop: 8 }}>{foot}</View> : null}
              </>
            )}
          </View>
        </View>
      </ScaleContext.Provider>
    </ChildOnly>
  );
}

const round = (size: number): ViewStyle => ({
  width: size,
  height: size,
  borderRadius: size / 2,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(255,255,255,0.75)',
  borderWidth: 1.5,
  borderColor: kidLine,
});

export function KidLock() {
  const px = usePx();
  const router = useRouter();
  const session = useSession();
  const childId = session.activeChild?.id;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Grown-up lock"
      onPress={() =>
        router.push({
          pathname: '/handover/pin',
          params: { childId: childId ? String(childId) : '', intent: 'exit' },
        })
      }
      style={round(px(64))}>
      <Icon name="lock-child-mode-corner" size={px(22)} color="#8C8177" />
    </Pressable>
  );
}

export function KidHome({ to = '/child/day' }: { to?: string }) {
  const px = usePx();
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Home" onPress={() => router.replace(to as Href)} style={round(px(64))}>
      <HomeMark size={px(26)} />
    </Pressable>
  );
}

export function KidBack({ to, onPress }: { to?: string; onPress?: () => void }) {
  const px = usePx();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        if (onPress) onPress();
        else if (to) router.replace(to as Href);
        else if (router.canGoBack()) router.back();
        else router.replace('/child' as Href);
      }}
      style={round(px(64))}>
      <Icon name="back-chevron-left" size={px(26)} color="#8C8177" />
    </Pressable>
  );
}

export function KidSay({ text }: { text: string }) {
  const px = usePx();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Read aloud" onPress={() => speak(text, { force: true })} style={round(px(64))}>
      <Icon name="sound-on" size={px(24)} color="#8C8177" />
    </Pressable>
  );
}

export function KidJar() {
  const px = usePx();
  const router = useRouter();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const jar = useJar(childId);
  const coins = jar.data?.coins ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="My coin jar"
      onPress={() => router.push('/child/jar' as Href)}
      style={round(px(64))}>
      <CoinJar width={px(30)} coins={coins} cost={jar.data?.goal?.cost ?? 0} coinSize={px(7)} />
    </Pressable>
  );
}

export function KidTitle({ children, size = 28 }: { children: string; size?: number }) {
  const px = usePx();
  return (
    <Text accessibilityRole="header" style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(size), letterSpacing: -0.4, color: kidInk, textAlign: 'center' }}>
      {children}
    </Text>
  );
}

export function KidDisplay({ children, size = 44 }: { children: string; size?: number }) {
  const px = usePx();
  return (
    <Text accessibilityRole="header" style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(size), lineHeight: px(size) * 1.05, letterSpacing: px(-1), color: kidInk, textAlign: 'center' }}>
      {children}
    </Text>
  );
}

export function KidBody({ children, size = 19, color = kidInk2 }: { children: string; size?: number; color?: string }) {
  const px = usePx();
  return (
    <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(size), lineHeight: px(size) * 1.3, color, textAlign: 'center' }}>
      {children}
    </Text>
  );
}

export function KidButton({
  label,
  onPress,
  icon,
  tone = 'acc',
  disabled,
  loading,
  small,
}: {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  tone?: 'acc' | 'calm' | 'gold';
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
}) {
  const px = usePx();
  const bg = tone === 'calm' ? '#5E8FD0' : tone === 'gold' ? '#F2B544' : kidAcc;
  const color = tone === 'gold' ? '#4A300A' : '#FFFFFF';
  const shadow = tone === 'calm' ? '0px 14px 28px -16px rgba(60,100,170,0.7)' : tone === 'gold' ? '0px 14px 28px -16px rgba(180,120,20,0.7)' : '0px 14px 28px -16px rgba(200,80,50,0.75)';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        height: px(small ? 72 : 88),
        borderRadius: px(small ? 36 : 44),
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: px(12),
        opacity: disabled ? 0.45 : pressed ? 0.92 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
        boxShadow: shadow,
      })}>
      {icon}
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(small ? 23 : 30), color, letterSpacing: -0.3 }}>
        {loading ? 'One moment' : label}
      </Text>
    </Pressable>
  );
}

export function KidButton2({
  label,
  onPress,
  icon,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: px(72),
        borderRadius: px(36),
        backgroundColor: '#FFFFFF',
        borderWidth: 1.5,
        borderColor: kidLine,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: px(8),
        opacity: disabled ? 0.45 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}>
      {icon}
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(23), color: kidInk }}>{label}</Text>
    </Pressable>
  );
}

export function KidTextButton({ label, onPress }: { label: string; onPress?: () => void }) {
  const px = usePx();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ minHeight: px(48), alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk2 }}>{label}</Text>
    </Pressable>
  );
}

export function KidTile({
  label,
  onPress,
  children,
  selected,
  style,
}: {
  label: string;
  onPress?: () => void;
  children: ReactNode;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: '#FFFFFF',
          borderRadius: px(30),
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: selected ? 4 : 0,
          borderColor: kidAcc,
          opacity: pressed ? 0.92 : 1,
          boxShadow: '0px 14px 32px -22px rgba(70,50,30,0.3)',
        },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

export function KidCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const px = usePx();
  return (
    <View style={[{ width: '100%', backgroundColor: '#FFFFFF', borderRadius: px(36), boxShadow: '0px 22px 48px -28px rgba(70,50,30,0.28)' }, style]}>
      {children}
    </View>
  );
}

export function Bob({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calm = useCalmMode();
  const reduced = useReducedMotion() || calm;
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    y.value = withRepeat(withTiming(-8, { duration: 1600 }), -1, true);
  }, [reduced, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

export function CheckMark({ size, color = '#FFFFFF' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5 9.2 17 19 7" stroke={color} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PlayMark({ size, color = '#FFFFFF' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5.5v13l11-6.5z" fill={color} />
    </Svg>
  );
}

export function HomeMark({ size, color = '#8C8177' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 11 12 4l8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z" fill={color} />
    </Svg>
  );
}

export function SunMark({ size, color = '#E7A13D' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={4} fill={color} />
      <Path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function MoonMark({ size, color = '#9C8AD6' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M15 3.2A8.2 8.2 0 1 0 20.8 14 6.4 6.4 0 0 1 15 3.2z" fill={color} />
    </Svg>
  );
}

export function TalkMark({ size, color = '#6F655C' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 6.5h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H10l-4.2 3.2A.8.8 0 0 1 4.5 19V8.5a2 2 0 0 1 2-2z" fill="none" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function MoreMark({ size, color = '#6F655C' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={8} cy={8} r={1.7} fill={color} />
      <Circle cx={16} cy={8} r={1.7} fill={color} />
      <Circle cx={8} cy={16} r={1.7} fill={color} />
      <Circle cx={16} cy={16} r={1.7} fill={color} />
    </Svg>
  );
}

export function HourMark({ size, color = '#B9AE9F' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 4h10M7 20h10M8 4c0 4 4 5 4 8s-4 4-4 8M16 4c0 4-4 5-4 8s4 4 4 8" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function HandMark({ size, color = '#FFFFFF' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 11V6.5a1.2 1.2 0 0 1 2.4 0V11M10.4 10.2V5.2a1.2 1.2 0 0 1 2.4 0v5.2M12.8 10V6.2a1.2 1.2 0 0 1 2.4 0V12M8 11.2c-1.4.2-2.5 1.4-2.5 3.1C5.5 17.8 8 20 12 20s6.2-2 6.5-5.2V11a1.2 1.2 0 0 0-2.4 0" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function CloseMark({ size, color = '#8C8177' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 7l10 10M17 7 7 17" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function CrossMark({ size, color = '#D9654B' }: { size: number; color?: string }) {
  return <CloseMark size={size} color={color} />;
}

export function ReplayMark({ size, color = '#6F655C' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M19 12a7 7 0 1 1-2-4.9" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M19 4.5V9h-4.5" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function BagMark({ size, color = '#6F655C' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5.5 8.5h13l-1 11a1.5 1.5 0 0 1-1.5 1.4H8a1.5 1.5 0 0 1-1.5-1.4z" fill={color} />
      <Path d="M9 10V7a3 3 0 0 1 6 0v3" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function TargetMark({ size, color = '#FFFFFF' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8.5} fill="none" stroke={color} strokeWidth={2.4} />
      <Circle cx={12} cy={12} r={4.5} fill="none" stroke={color} strokeWidth={2.4} />
      <Circle cx={12} cy={12} r={1.3} fill={color} />
    </Svg>
  );
}

export function SparkleMark({ size, color = '#F2B544' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3c.8 4.2 2.8 6.2 7 7-4.2.8-6.2 2.8-7 7-.8-4.2-2.8-6.2-7-7 4.2-.8 6.2-2.8 7-7z" fill={color} />
    </Svg>
  );
}

export function StickerMark({ size, color = '#6F655C' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5V13l-6 6H6.5A1.5 1.5 0 0 1 5 17.5z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M19 13h-4.5a1.5 1.5 0 0 0-1.5 1.5V19" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M10.5 8.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" fill={color} />
    </Svg>
  );
}

/** Gold hold-to-confirm button: a grown-up has to hold it, a child tap does nothing. */
export function KidHoldButton({
  label,
  onDone,
  icon,
  disabled,
  loading,
}: {
  label: string;
  onDone: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
}) {
  const px = usePx();
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  };

  useEffect(() => stop, []);

  const start = () => {
    if (disabled || loading || timer.current) return;
    const begun = Date.now();
    timer.current = setInterval(() => {
      const next = Math.min(1, (Date.now() - begun) / 1400);
      setProgress(next);
      if (next >= 1) {
        stop();
        onDone();
      }
    }, 40);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPressIn={start}
      onPressOut={stop}
      style={{
        height: px(88),
        borderRadius: px(44),
        backgroundColor: '#F2B544',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: px(12),
        opacity: disabled ? 0.45 : 1,
        boxShadow: '0px 14px 28px -16px rgba(180,120,20,0.7)',
      }}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(progress * 100)}%`, backgroundColor: '#E5A52E' }} />
      {icon}
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(25), color: '#4A300A', letterSpacing: -0.3 }}>
        {loading ? 'One moment' : label}
      </Text>
    </Pressable>
  );
}

export function KidSegmented({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const px = usePx();
  return (
    <View
      style={{
        width: '100%',
        height: px(72),
        borderRadius: px(36),
        backgroundColor: '#F1EBE2',
        padding: px(4),
        flexDirection: 'row',
        gap: px(4),
      }}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.id)}
            style={{
              flex: 1,
              borderRadius: px(28),
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? '#FFFFFF' : 'transparent',
              boxShadow: on ? '0px 4px 12px -8px rgba(70,50,30,0.4)' : undefined,
            }}>
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(19), color: on ? kidInk : kidInk2 }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function KidSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const px = usePx();
  const layout = useLayout();
  const scale = useKidScale();
  const column = Math.min(layout.width, Math.round(390 * scale));
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(46,41,37,0.28)' }}
      />
      <View
        style={{
          width: column,
          alignSelf: 'center',
          backgroundColor: '#FFFCF8',
          borderTopLeftRadius: px(40),
          borderTopRightRadius: px(40),
          paddingTop: px(14),
          paddingHorizontal: px(24),
          paddingBottom: Math.max(layout.insets.bottom, px(34)),
          alignItems: 'center',
          gap: px(14),
          boxShadow: '0px -20px 50px -20px rgba(50,30,10,0.3)',
        }}>
        <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: '#E3D9CC' }} />
        {children}
      </View>
    </View>
  );
}

export function CoinPrice({ count, size }: { count: number; size: number }) {
  return (
    <View accessibilityLabel={`${count} ${count === 1 ? 'coin' : 'coins'}`} style={{ flexDirection: 'row' }}>
      {Array.from({ length: Math.min(Math.max(count, 1), 8) }, (_, index) => (
        <Image
          key={index}
          source={sprite.coin}
          style={{ width: size, height: size, marginLeft: index ? -size * 0.3 : 0 }}
          contentFit="contain"
        />
      ))}
    </View>
  );
}

export function OfflineLine() {
  return (
    <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: 14, color: kidInk2, textAlign: 'center', marginBottom: 8 }}>
      You're offline. This phone can still show what it already has.
    </Text>
  );
}
