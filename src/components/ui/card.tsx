import { View, type StyleProp, type ViewStyle } from 'react-native';

import { parent, shadow } from '@/theme/tokens';

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          borderRadius: 22,
          ...shadow('e1'),
        },
        padded ? { padding: 16 } : null,
        style,
      ]}>
      {children}
    </View>
  );
}
