import { Stack } from 'expo-router';

import { parent } from '@/theme/tokens';

export default function FoodLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: parent.color.bg },
      }}
    />
  );
}
