import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { previewInvitation } from '@/api/endpoints/invites';
import { ApiError, messageFor } from '@/api/errors';
import { normalizeInviteCode } from '@/api/invite-code';
import { Button } from '@/components/ui/button';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { holdInvite } from '@/session/invite-hold';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import {
  Art,
  LinkLine,
  blockedCopy,
  ink,
  ink2,
  ink3,
} from '@/features/invite/components/invite-chrome';

export function JoinFamily() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const normalized = normalizeInviteCode(code);

  async function join() {
    if (!normalized) return;
    setSending(true);
    setError('');
    setOffline(false);
    try {
      const preview = await previewInvitation(normalized);
      if (preview.state === 'expired') {
        router.push({ pathname: '/(invite)/expired', params: { who: preview.inviterName } } as Href);
        return;
      }
      const blocked = blockedCopy(preview.state);
      if (blocked) {
        setError(blocked);
        return;
      }
      holdInvite(preview);
      router.push(`/i/${encodeURIComponent(normalized)}` as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') {
        setOffline(true);
      } else {
        setError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen
      column="onboarding"
      keyboard
      footer={<LinkLine pre="No invite yet? " link="Ask for one" onPress={() => router.push('/(invite)/ask' as Href)} />}>
      <TopBar onBack={() => router.back()} />
      <View style={{ marginTop: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: fontFamily.geist600, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: ink }}>
          Join a family
        </Text>
        <Text style={{ marginTop: 8, fontFamily: fontFamily.geist400, fontSize: 16, lineHeight: 23, letterSpacing: -0.1, color: ink2 }}>
          Open the invite link from your email on this phone. It brings you straight in.
        </Text>
      </View>
      {offline ? (
        <View style={{ marginTop: 16 }}>
          <OfflineBanner onRetry={() => void join()} />
        </View>
      ) : null}
      <View
        style={{
          marginTop: 20,
          padding: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 14,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <Art id="invite" size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: ink }}>
            {'Look for "invited you to Little Lights"'}
          </Text>
          <Text style={{ marginTop: 2, fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 18, color: ink3 }}>
            It comes from noreply@littlelights.space
          </Text>
        </View>
      </View>
      <View style={{ marginTop: 26, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: parent.color.border2 }} />
        <Text style={{ fontFamily: fontFamily.geist400, fontSize: 13, lineHeight: 18, color: ink3 }}>or</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: parent.color.border2 }} />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Invite code"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            setError('');
            setOffline(false);
          }}
          placeholder="e.g. LL-8492"
          autoCapitalize="characters"
          returnKeyType="go"
          onSubmit={() => void join()}
          maxLength={12}
          hint="It's in the same email, under the button."
          error={error}
          fontSize={17}
          letterSpacing={-0.2}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <Button label="Join" variant="secondary" disabled={!normalized || sending} loading={sending} onPress={() => void join()} />
      </View>
    </Screen>
  );
}
