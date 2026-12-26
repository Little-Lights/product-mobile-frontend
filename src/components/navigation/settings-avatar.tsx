import { Pressable } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Avatar } from '@/components/ui/avatar';
import { useSession } from '@/providers/session-provider';
import { parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export function SettingsAvatar({ size = 40 }: { size?: number }) {
  const router = useRouter();
  const { me } = useSession();
  const name = me?.profile.name?.trim() || 'You';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => router.push('/settings' as Href)}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: parent.color.border,
        backgroundColor: parent.color.surface,
        opacity: pressed ? 0.85 : 1,
        ...shadow('e1'),
      })}>
      <Avatar uri={mediaUrl(me?.profile.avatar_url)} name={name} size={size - 2} />
    </Pressable>
  );
}
