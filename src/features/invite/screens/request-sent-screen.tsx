import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Banner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  Glow,
  QuietButton,
  art,
  backOrStart,
  ink,
  ink2,
  searchParam,
} from '@/features/invite/components/invite-chrome';

export function RequestSent() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ parent?: string; email?: string; who?: string }>();
  const parentEmail = searchParam(params.parent);
  const requesterEmail = searchParam(params.email);
  const who = firstWord(searchParam(params.who));

  if (!parentEmail || !requesterEmail) {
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

  return (
    <Screen
      column="onboarding"
      footer={
        <>
          <Button
            label="Done"
            onPress={() =>
              router.push({
                pathname: '/(invite)/waiting',
                params: { email: requesterEmail, ...(who ? { who } : {}) },
              } as Href)
            }
          />
          <QuietButton
            label="Send to a different email"
            onPress={() => {
              if (router.canGoBack()) router.back();
              else {
                router.replace({
                  pathname: '/(invite)/ask',
                  params: { email: requesterEmail, parent: parentEmail, ...(who ? { who } : {}) },
                } as Href);
              }
            }}
          />
        </>
      }>
      <TopBar />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 110, width: 124, height: 124, alignSelf: 'center' }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 220, height: 220, left: -48, top: -50 }}>
          <Glow size={220} />
        </View>
        <Image source={art.sent} style={{ width: 124, height: 124, zIndex: 1 }} contentFit="contain" />
      </View>
      <View style={{ marginTop: 24, alignItems: 'center' }}>
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: fontFamily.geist600,
            fontSize: 30,
            lineHeight: 36,
            letterSpacing: -1,
            color: ink,
            textAlign: 'center',
          }}>
          Request sent
        </Text>
        <Text
          style={{
            marginTop: 8,
            fontFamily: fontFamily.geist400,
            fontSize: 16,
            lineHeight: 23,
            letterSpacing: -0.1,
            color: ink2,
            textAlign: 'center',
          }}>
          We emailed <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 23, color: ink }}>{parentEmail}</Text>
          {`. When they add you, your invite will arrive at ${requesterEmail}.`}
        </Text>
      </View>
      <View
        style={{
          marginTop: 24,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <Icon name="lock-outline" size={20} color={ink2} />
        <Text style={{ flex: 1, fontFamily: fontFamily.geist400, fontSize: 14, lineHeight: 19, color: ink2 }}>
          Until then, you won't see anything about their child.
        </Text>
      </View>
    </Screen>
  );
}
