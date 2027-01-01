import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CURRENT_PRIVACY_POLICY_VERSION, saveAccountConsent } from '@/api/endpoints/account';
import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/legal';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { openUrl } from '@/utils/open-url';

const PRIVACY_ROWS = [
  {
    icon: require('../../../../assets/optimized/ico-family.webp'),
    title: 'Only people you invite can see it',
    line: 'You choose what each person sees.',
  },
  {
    icon: require('../../../../assets/optimized/ico-notsold.webp'),
    title: 'Never sold, never used to train AI',
    line: 'Not by us, and not by anyone we work with.',
  },
  {
    icon: require('../../../../assets/optimized/ico-noads.webp'),
    title: 'No ads, ever',
    line: "We're paid by families, not advertisers.",
  },
  {
    icon: require('../../../../assets/optimized/ico-encrypt.webp'),
    title: 'Health notes are encrypted',
    line: 'Medical notes and the calm plan are locked.',
  },
  {
    icon: require('../../../../assets/optimized/ico-delete.webp'),
    title: 'Yours to delete, any time',
    line: 'One tap removes everything for good.',
  },
] as const;

function leave(router: ReturnType<typeof useRouter>, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
export function PrivacyScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

  const openLegal = async (url: string) => {
    const opened = await openUrl(url);
    if (!opened) toast.show({ title: 'Could not open that page' });
  };

  const acceptAndContinue = async () => {
    if (!agreed || saving) return;
    setSaving(true);
    try {
      await saveAccountConsent({
        privacy_policy_version: CURRENT_PRIVACY_POLICY_VERSION,
        terms_agreed: true,
        privacy_agreed: true,
        data_processing_agreed: true,
      });
      router.push('/(setup)/about' as Href);
    } catch (caught) {
      const detail = caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline');
      toast.show({ title: "Couldn't save agreement", detail });
      if (!online) router.push('/(setup)/about' as Href);
    } finally {
      setSaving(false);
    }
  };
  const childLabel = 'your child';

  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            onPress={() => setAgreed((value) => !value)}
            style={{
              flexDirection: 'row',
              gap: 12,
              alignItems: 'flex-start',
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: parent.color.border,
            }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 8,
                borderWidth: 1.5,
                borderColor: agreed ? parent.color.ink : parent.color.border2,
                backgroundColor: agreed ? parent.color.ink : '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 1,
              }}>
              {agreed ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
            </View>
            <Text style={{ flex: 1, fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 19, color: parent.color.ink2 }}>
              I'm {childLabel}'s parent or legal guardian, and I agree to the{' '}
              <Text
                accessibilityRole="link"
                onPress={() => void openLegal(TERMS_URL)}
                style={{ textDecorationLine: 'underline' }}>
                Terms
              </Text>{' '}
              and{' '}
              <Text
                accessibilityRole="link"
                onPress={() => void openLegal(PRIVACY_POLICY_URL)}
                style={{ textDecorationLine: 'underline' }}>
                Privacy Policy
              </Text>
              .
            </Text>
          </Pressable>
          <Button
            label="Agree and continue"
            disabled={!agreed}
            loading={saving}
            onPress={() => void acceptAndContinue()}
          />
        </View>
      }>
      <TopBar onBack={() => leave(router, '/(auth)/your-name' as Href)} />
      <View style={{ alignItems: 'center', marginTop: 6 }}>
        <View
          style={{
            width: 150,
            height: 112,
            borderTopLeftRadius: 75,
            borderTopRightRadius: 75,
            borderBottomLeftRadius: 22,
            borderBottomRightRadius: 22,
            overflow: 'hidden',
            backgroundColor: '#EFE7DA',
            ...shadow('e2'),
          }}>
          <Image
            source={require('../../../../assets/images/hero-house.jpg')}
            style={{ position: 'absolute', left: -84, top: -172, width: 318, height: 424 }}
            contentFit="cover"
            contentPosition="center"
          />
        </View>
      </View>
      <Text
        accessibilityRole="header"
        style={{
          textAlign: 'center',
          alignSelf: 'center',
          maxWidth: 290,
          marginTop: 12,
          fontFamily: fontFamily.geist600,
          fontSize: 27,
          lineHeight: 33,
          letterSpacing: -1,
          color: parent.color.ink,
        }}>
        Your child's details{'\n'}stay with your family
      </Text>
      <View style={{ marginTop: 8 }}>
        {PRIVACY_ROWS.map((row, index) => (
          <View
            key={row.title}
            style={{
              flexDirection: 'row',
              gap: 14,
              alignItems: 'flex-start',
              paddingVertical: 10,
              paddingHorizontal: 2,
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: parent.color.border,
            }}>
            <Image source={row.icon} style={{ width: 40, height: 40 }} contentFit="contain" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.25, color: parent.color.ink }}>
                {row.title}
              </Text>
              <Text style={{ fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 18, marginTop: 2, color: parent.color.ink3 }}>
                {row.line}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}
