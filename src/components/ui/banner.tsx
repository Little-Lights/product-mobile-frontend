import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export function Banner({
  body,
  actionLabel,
  onAction,
}: {
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        borderRadius: 18,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
      }}>
      <Icon name="offline-wifi-off" size={18} color={parent.color.ink2} />
      <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 19, color: parent.color.ink2 }}>{body}</Text>
      {actionLabel ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={6}>
          <Text variant="label" style={{ color: parent.color.ink }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function OfflineBanner({
  savedAt,
  onRetry,
  tone = 'card',
}: {
  savedAt?: string;
  onRetry?: () => void;
  tone?: 'card' | 'saved';
}) {
  const when = (savedAt ?? '').replace(/\s*[AP]M$/i, '');
  const body = when
    ? `You're offline. Showing what was saved at ${when}. Changes will send when you're back.`
    : "You're offline. Showing what was saved. Changes will send when you're back.";
  if (tone === 'saved') {
    return (
      <View
        style={{
          borderRadius: 14,
          paddingVertical: 10,
          paddingHorizontal: 14,
          backgroundColor: '#EFEAE2',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}>
        <Icon name="offline-wifi-off" size={18} color={parent.color.ink2} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: parent.color.ink2 }}>{body}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={onRetry} hitSlop={6}>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  return <Banner body={body} actionLabel="Try again" onAction={onRetry} />;
}
