import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { clearInvite } from '@/session/invite-hold';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { breakpoints, fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { Paper } from '@/features/auth/components/auth-chrome';

export function WelcomeScreen() {
  const layout = useLayout();
  const router = useRouter();
  const session = useSession();
  const bottomGap = Math.max(layout.insets.bottom, 16) + 8;
  const wide = layout.width >= breakpoints.tablet;
  const heroWidth = wide ? Math.min(layout.width - 48, 520) : layout.width;
  const heroHeight = wide ? Math.round(Math.min(Math.max(layout.height * 0.46, 280), heroWidth * 0.98)) : undefined;
  useEffect(() => {
    if (session.status === 'signed-in') router.replace('/' as Href);
  }, [router, session.status]);
  return (
    <Paper warm>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={{ flex: 1, minHeight: layout.height }}>
      <View
        style={
          wide
            ? { height: heroHeight, overflow: 'hidden', alignItems: 'center' }
            : { flexGrow: 1, flexShrink: 1, minHeight: 220, overflow: 'hidden' }
        }>
        <View
          style={{
            width: wide ? heroWidth : '100%',
            height: wide ? heroHeight : '100%',
            position: 'relative',
            overflow: 'hidden',
          }}>
        <Image
          source={require('../../../../assets/images/hero-house.jpg')}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
          contentFit="cover"
          contentPosition={wide ? 'center' : 'top'}
        />
        <LinearGradient
          colors={['rgba(247,228,196,0)', '#F7E4C4']}
          locations={[0, 0.8]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: wide ? 88 : 140 }}
        />
        </View>
      </View>
      {layout.height >= 700 ? (
        <View
          style={{
            position: 'absolute',
            top: layout.insets.top + 13,
            left: 0,
            right: 0,
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            zIndex: 3,
          }}>
          <Text style={{ color: '#E2A23B', fontSize: 16 }}>✦</Text>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15, color: parent.color.ink }}>Little Lights</Text>
        </View>
      ) : null}
      <View
        style={{
          flexShrink: 0,
          paddingHorizontal: 24,
          paddingBottom: bottomGap,
          alignItems: 'center',
          zIndex: 4,
        }}>
        <View style={{ width: '100%', maxWidth: 432, alignItems: 'center' }}>
          <Text
            style={{
              alignSelf: 'stretch',
              fontFamily: fontFamily.geist600,
              fontSize: 36,
              lineHeight: 38,
              letterSpacing: -1.4,
              color: parent.color.ink,
              textAlign: 'center',
            }}>
            Every little step,
          </Text>
          <Text
            style={{
              alignSelf: 'stretch',
              fontFamily: fontFamily.serifItalic,
              fontSize: 44,
              lineHeight: 44,
              letterSpacing: -0.5,
              color: parent.color.ink,
              textAlign: 'center',
            }}>
            together.
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.geist400,
              fontSize: 15.5,
              lineHeight: 21,
              color: parent.color.ink2,
              alignSelf: 'stretch',
              textAlign: 'center',
              marginTop: 8,
              maxWidth: 320,
            }}>
            A calm place to care for your child, practise together, and keep the whole family close.
          </Text>
          <View style={{ width: '100%', marginTop: 20, gap: 10 }}>
            <Button
              label="Create account"
              onPress={() => {
                clearInvite();
                router.push({ pathname: '/(auth)/email', params: { intent: 'signup' } } as Href);
              }}
            />
            <Button
              label="Log in"
              variant="secondary"
              onPress={() => {
                clearInvite();
                router.push({ pathname: '/(auth)/email', params: { intent: 'login' } } as Href);
              }}
            />
          </View>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Join a family"
            onPress={() => router.push('/(invite)/join' as Href)}
            style={{ marginTop: 14, minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontSize: 14.5, color: parent.color.ink2, textAlign: 'center' }}>
              Have an invite code?{' '}
              <Text
                style={{
                  fontFamily: fontFamily.geist600,
                  fontSize: 14.5,
                  color: parent.color.ink,
                  textDecorationLine: 'underline',
                  textDecorationColor: parent.color.border2,
                }}>
                Join a family
              </Text>
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignItems: 'center', marginTop: 16 }}>
            <Text style={{ fontSize: 13, color: parent.color.ink3 }}>Coming soon:</Text>
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                height: 32,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.55)',
                borderWidth: 1,
                borderColor: 'rgba(160,130,90,0.18)',
                alignItems: 'center',
              }}>
              <Icon name="brand-apple" size={15} color={parent.color.ink3} />
              <Text style={{ fontSize: 13, fontFamily: fontFamily.geist500, color: parent.color.ink3 }}>Apple</Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                height: 32,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.55)',
                borderWidth: 1,
                borderColor: 'rgba(160,130,90,0.18)',
                alignItems: 'center',
              }}>
              <Icon name="brand-google" size={15} color={parent.color.ink3} />
              <Text style={{ fontSize: 13, fontFamily: fontFamily.geist500, color: parent.color.ink3 }}>Google</Text>
            </View>
          </View>
        </View>
      </View>
      </View>
      </ScrollView>
    </Paper>
  );
}
