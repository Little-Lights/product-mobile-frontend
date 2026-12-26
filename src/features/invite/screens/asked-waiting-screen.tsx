import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  Art,
  backOrStart,
  ink,
  ink2,
  searchParam,
} from '@/features/invite/components/invite-chrome';

export function AskedWaiting() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ email?: string; who?: string }>();
  const email = searchParam(params.email);
  const who = firstWord(searchParam(params.who));
  const [opening, setOpening] = useState(false);
  const [mailError, setMailError] = useState('');

  async function openMail() {
    setMailError('');
    setOpening(true);
    const target = Platform.OS === 'ios' ? 'message://' : 'mailto:';
    try {
      await Linking.openURL(target);
    } catch {
      try {
        if (target !== 'mailto:') await Linking.openURL('mailto:');
        else setMailError("We couldn't open the email app.");
      } catch {
        setMailError("We couldn't open the email app.");
      }
    } finally {
      setOpening(false);
    }
  }

  if (!email) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => backOrStart(router)} />
        {!online ? (
          <View style={{ marginTop: 8 }}>
            <Banner body="You're offline. We'll keep trying." />
          </View>
        ) : null}
        <View style={{ marginTop: 16 }}>
          <EmptyState
            title="No request yet"
            body="Ask a parent for an invite, and we'll email them."
            actionLabel="Ask for an invite"
            onAction={() => router.replace('/(invite)/ask' as Href)}
          />
        </View>
      </Screen>
    );
  }

  const asked = who || 'them';
  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ width: '100%', gap: 30 }}>
          <Button label="Open email app" icon="mail-envelope" loading={opening} onPress={() => void openMail()} />
          <Button label="Back to start" variant="secondary" onPress={() => router.replace('/(auth)/welcome' as Href)} />
        </View>
      }>
      <TopBar onBack={() => backOrStart(router)} />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 60, alignItems: 'center' }}>
        <Art id="mail" size={96} />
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
          {`We've asked ${asked}`}
        </Text>
        <Text
          style={{
            marginTop: 8,
            marginHorizontal: 8,
            fontFamily: fontFamily.geist400,
            fontSize: 15,
            lineHeight: 22,
            color: ink2,
            textAlign: 'center',
          }}>
          {who
            ? `When she says yes, you'll get an email at ${email} with your invite. You can close the app until then.`
            : `When they say yes, you'll get an email at ${email} with your invite. You can close the app until then.`}
        </Text>
      </View>
      {mailError ? (
        <Text
          style={{
            marginTop: 16,
            fontFamily: fontFamily.geist600,
            fontSize: 15,
            lineHeight: 21,
            color: parent.color.dangerInk,
            textAlign: 'center',
          }}>
          {mailError}
        </Text>
      ) : null}
    </Screen>
  );
}
