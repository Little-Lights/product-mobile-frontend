import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import { useUnreadCount } from '@/queries/use-notifications';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

export function NotificationBell({ size = 44, iconSize = 22 }: { size?: number; iconSize?: number }) {
  const router = useRouter();
  const { status, childMode } = useSession();
  const unread = useUnreadCount(status === 'signed-in' && !childMode);
  const count = unread.data?.unread_count ?? 0;
  const label = count > 0 ? `Notifications, ${count} unread` : 'Notifications';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push('/notifications' as Href)}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        opacity: pressed ? 0.85 : 1,
        ...shadow('e1'),
      })}>
      <Icon name="bell-reminder" size={iconSize} color={parent.color.ink} />
      {count > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            paddingHorizontal: 4,
            backgroundColor: parent.color.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('700'), fontSize: 10, lineHeight: 12, color: '#FFFFFF' }}>
            {count > 9 ? '9+' : String(count)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
