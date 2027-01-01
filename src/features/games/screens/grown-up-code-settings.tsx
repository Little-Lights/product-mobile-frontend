import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { InfoRow, SectionLabel } from '@/features/profile/components/parts';
import { List } from '@/components/ui/list';
import { hasCode } from '@/features/games/lib/grown-up-code';
import { loadDefaultPlayTime, playTimeLabel } from '@/features/games/lib/play-time';
import { useChildFirstName } from '@/features/games/screens/games-tab';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

const lockArt = require('../../../../assets/optimized/games/priv-lock.webp');

/** Settings > Grown-up code: change the code, reset it by email, change the default play time. */
export function GrownUpCodeSettingsScreen() {
  const router = useRouter();
  const childName = useChildFirstName() || 'your child';
  const [set, setSet] = useState<boolean | null>(null);
  const [playTime, setPlayTime] = useState<string>('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void hasCode().then((has) => {
        if (alive) setSet(has);
      });
      void loadDefaultPlayTime().then((choice) => {
        if (alive) setPlayTime(playTimeLabel(choice.minutes));
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings' as Href);
  };

  return (
    <Screen>
      <TopBar title="Grown-up code" onBack={goBack} />
      <View
        style={{
          marginTop: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingVertical: 14,
          paddingHorizontal: 16,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: '#EAE3D7',
          borderRadius: 22,
          ...shadow('e1'),
        }}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#F4EFE6', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={lockArt} style={{ width: 38, height: 38 }} contentFit="contain" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('700'), fontSize: 16, letterSpacing: -0.2, color: parent.color.ink }}>
            {set === false ? 'No grown-up code yet' : `Hand to ${childName} is protected`}
          </Text>
          <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink3, marginTop: 2 }}>
            {set === false ? 'You can make one here, or the first time you use Hand to ' + childName : 'Your 4-digit code is set'}
          </Text>
        </View>
      </View>

      <SectionLabel>Code</SectionLabel>
      <List>
        {set === false ? (
          <InfoRow
            title="Set code"
            last
            onPress={() => router.push({ pathname: '/learn/grown-up-code', params: { mode: 'setup', from: 'settings' } } as unknown as Href)}
          />
        ) : (
          <>
            <InfoRow
              title="Change code"
              onPress={() => router.push({ pathname: '/learn/grown-up-code', params: { mode: 'change', from: 'settings' } } as unknown as Href)}
            />
            <InfoRow
              title="Forgot code? Reset by email"
              last
              onPress={() => router.push({ pathname: '/learn/grown-up-reset', params: { from: 'settings' } } as unknown as Href)}
            />
          </>
        )}
      </List>

      <SectionLabel>{`Hand to ${childName}`}</SectionLabel>
      <List>
        <InfoRow
          title="Default play time"
          value={playTime || undefined}
          last
          onPress={() => router.push('/settings/play-time' as Href)}
        />
      </List>

      <Text style={{ ...geist('400'), marginTop: 12, marginHorizontal: 12, fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
        Your grown-up code is needed to leave a game or lesson you handed to {childName}. If you forget it, reset it by email.
      </Text>
    </Screen>
  );
}
