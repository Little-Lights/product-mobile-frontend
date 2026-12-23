import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { motionTiming } from '@/theme/motion';
import { parent } from '@/theme/tokens';

export default function LearnFlowLayout() {
  const reduced = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'fade' : 'slide_from_right',
        animationDuration: reduced ? motionTiming.fade : motionTiming.screen,
        contentStyle: { backgroundColor: parent.color.bg },
      }}>
      <Stack.Screen
        name="together/[id]"
        options={{
          animation: reduced ? 'fade' : 'slide_from_bottom',
          animationDuration: reduced ? motionTiming.fade : motionTiming.sheet,
        }}
      />
    </Stack>
  );
}
