import { Stack } from 'expo-router';

import { parent } from '@/theme/tokens';

export default function LearnFlowLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: parent.color.bg },
      }}>
      <Stack.Screen name="together/[id]" options={{ animation: 'slide_from_bottom' }} />
    </Stack>
  );
}
