import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';

import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return (parts[0]?.slice(0, 1) ?? '').toUpperCase();
  return `${parts[0]?.slice(0, 1) ?? ''}${parts[1]?.slice(0, 1) ?? ''}`.toUpperCase();
}

export function Avatar({
  uri,
  name,
  size = 44,
  fill,
  ink,
  style,
}: {
  uri?: string | null;
  name?: string | null;
  size?: number;
  fill?: string;
  ink?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const label = initialsFrom(name ?? firstWord(name) ?? '');
  const photo = uri && !uri.endsWith('default.jpeg') ? uri : null;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: photo ? parent.color.avatarFill : (fill ?? parent.color.avatarInitialsBg),
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text
          style={{
            ...geist('600'),
            fontSize: Math.round(size * 0.36),
            color: ink ?? parent.color.avatarInitialsInk,
          }}>
          {label}
        </Text>
      )}
    </View>
  );
}
