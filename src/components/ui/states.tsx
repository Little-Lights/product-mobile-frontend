import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { isPermissionDenied } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { OfflineBanner } from '@/components/ui/banner';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const shine = useSharedValue(0.45);
  useEffect(() => {
    shine.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [shine]);
  const anim = useAnimatedStyle(() => ({ opacity: shine.value }));
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: rows }, (_, index) => (
        <Animated.View
          key={index}
          style={[
            {
              height: 64,
              borderRadius: 22,
              backgroundColor: parent.color.surface2,
            },
            anim,
          ]}
        />
      ))}
    </View>
  );
}

export function TodaySkeleton() {
  const shine = useSharedValue(0.55);
  useEffect(() => {
    shine.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [shine]);
  const anim = useAnimatedStyle(() => ({ opacity: shine.value }));
  const bone = '#EEE6DA';
  return (
    <View>
      <Text
        variant="label"
        style={{
          marginTop: 18,
          marginBottom: 8,
          marginHorizontal: 4,
          color: parent.color.ink3,
          letterSpacing: 0.78,
          textTransform: 'uppercase',
        }}>
        Today
      </Text>
      <View
        style={{
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          borderRadius: 22,
          overflow: 'hidden',
        }}>
        {Array.from({ length: 4 }, (_, index) => (
          <View
            key={index}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderBottomWidth: index === 3 ? 0 : 1,
              borderBottomColor: parent.color.border,
            }}>
            <Animated.View style={[{ width: 40, height: 14, borderRadius: 10, backgroundColor: bone }, anim]} />
            <Animated.View style={[{ width: 48, height: 48, borderRadius: 14, backgroundColor: bone }, anim]} />
            <View style={{ flex: 1, gap: 8 }}>
              <Animated.View style={[{ height: 14, width: '70%', borderRadius: 10, backgroundColor: bone }, anim]} />
              <Animated.View style={[{ height: 12, width: '45%', borderRadius: 10, backgroundColor: bone }, anim]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        backgroundColor: parent.color.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: parent.color.border,
        paddingVertical: 28,
        paddingHorizontal: 20,
        alignItems: 'center',
        gap: 8,
      }}>
      <Text variant="h3" style={{ textAlign: 'center', color: parent.color.ink }}>
        {title}
      </Text>
      <Text style={{ textAlign: 'center' }}>{body}</Text>
      {actionLabel ? <Button label={actionLabel} onPress={onAction} size="sm" style={{ marginTop: 10 }} /> : null}
    </View>
  );
}

export function AccessOffState({
  title = 'This section is turned off',
  body = 'Ask the family owner if you need access.',
}: {
  title?: string;
  body?: string;
}) {
  return (
    <View style={{ alignItems: 'center', paddingTop: 48, gap: 12 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: parent.color.surface2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="lock-outline" size={28} color={parent.color.ink2} />
      </View>
      <Text variant="h3" style={{ color: parent.color.ink, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ textAlign: 'center', paddingHorizontal: 24 }}>{body}</Text>
    </View>
  );
}

export function MissingState({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ alignItems: 'center', paddingTop: 48, gap: 12 }}>
      <Text variant="h3" style={{ color: parent.color.ink, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ textAlign: 'center', paddingHorizontal: 24 }}>{body}</Text>
    </View>
  );
}

export function ErrorState({
  title = "Lessons didn't load",
  body = 'Check your internet. Lessons that are already on this phone still play.',
  error,
  onRetry,
}: {
  title?: string;
  body?: string;
  error?: unknown;
  onRetry?: () => void;
}) {
  if (isPermissionDenied(error)) {
    return <AccessOffState />;
  }
  return (
    <View style={{ alignItems: 'center', paddingTop: 48, gap: 12 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: parent.color.surface2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="offline-wifi-off" size={28} color={parent.color.ink2} />
      </View>
      <Text variant="h3" style={{ color: parent.color.ink, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ textAlign: 'center', paddingHorizontal: 24 }}>{body}</Text>
      <Button label="Try again" icon="resend-refresh" onPress={onRetry} style={{ alignSelf: 'stretch', marginTop: 8 }} />
    </View>
  );
}

export { OfflineBanner };
