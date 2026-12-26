import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: 'Not found', headerShown: false }} />
      <Screen scroll={false}>
        <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
          <Text variant="h3" style={{ color: parent.color.ink, textAlign: 'center' }}>
            This screen is not in Little Lights
          </Text>
          <Text style={{ textAlign: 'center' }}>The link may be old, or the page may have moved.</Text>
          <Button label="Go home" onPress={() => router.replace('/')} />
        </View>
      </Screen>
    </>
  );
}
