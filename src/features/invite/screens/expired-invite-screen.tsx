import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  Art,
  backOrStart,
  ink,
  ink2,
} from '@/features/invite/components/invite-chrome';

export function ExpiredInvite({ inviterName }: { inviterName: string }) {
  const router = useRouter();
  const online = useOnline();
  const who = firstWord(inviterName);
  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ width: '100%', gap: 30 }}>
          <Button
            label={who ? `Ask ${who} for a new invite` : 'Ask for a new invite'}
            onPress={() =>
              router.push({
                pathname: '/(invite)/ask',
                params: who ? { who } : {},
              } as Href)
            }
          />
          <Button label="I have a code" variant="secondary" onPress={() => router.push('/(invite)/join' as Href)} />
        </View>
      }>
      <TopBar onBack={() => backOrStart(router)} />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 60, alignItems: 'center' }}>
        <Art id="clock" size={96} />
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 18,
            fontFamily: fontFamily.geist600,
            fontSize: 27,
            lineHeight: 32,
            letterSpacing: -0.8,
            color: ink,
            textAlign: 'center',
          }}>
          This invite has run out
        </Text>
        <Text
          style={{
            marginTop: 8,
            marginHorizontal: 10,
            fontFamily: fontFamily.geist400,
            fontSize: 15,
            lineHeight: 22,
            color: ink2,
            textAlign: 'center',
          }}>
          {who
            ? `Invites work for 24 hours. ${who} can send you a new one in a tap.`
            : 'Invites work for 24 hours. They can send you a new one in a tap.'}
        </Text>
      </View>
    </Screen>
  );
}
