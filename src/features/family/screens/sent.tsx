import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { Art, CopyLink, art } from '@/features/family/components/parts';
import { inviteLink, spacedCode } from '@/features/family/lib/format';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { shareContent } from '@/utils/share';

export function InviteSent() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; email?: string; name?: string; code?: string; detail?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const name = firstWord(typeof params.name === 'string' ? params.name : '') || 'them';
  const code = typeof params.code === 'string' ? params.code.trim() : '';
  const detail = typeof params.detail === 'string' ? params.detail.trim() : '';
  const link = code ? inviteLink(code) : '';
  const [copied, setCopied] = useState(false);

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/family');
  };

  const copy = async () => {
    const value = link || email;
    if (!value) return;
    await Clipboard.setStringAsync(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    const message = [link, code ? `Code ${code}` : ''].filter(Boolean).join('\n')
      || (email ? `An invite is waiting at ${email}.` : 'An invite is waiting in your email.');
    const outcome = await shareContent({ message });
    if (outcome === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Screen
      footer={
        <>
          <Button label="Share link" icon="share" onPress={() => void share()} />
          <Button label="Done" variant="secondary" onPress={done} />
        </>
      }>
      <TopBar close onBack={done} />
      <View style={{ alignItems: 'center', marginTop: 10 }}>
        <Art source={art.mail} size={88} />
        <Text
          style={{
            ...geist('600'),
            fontSize: 27,
            lineHeight: 32,
            letterSpacing: -0.8,
            color: parent.color.ink,
            marginTop: 14,
            textAlign: 'center',
          }}>
          Invite sent to {name}
        </Text>
        <Text
          style={{
            fontSize: 15,
            lineHeight: 22,
            color: parent.color.ink2,
            marginTop: 8,
            textAlign: 'center',
            paddingHorizontal: 8,
          }}>
          {email
            ? `We emailed ${email}. You can also send them the link yourself. It works for 24 hours.`
            : 'You can also send them the link yourself. It works for 24 hours.'}
        </Text>
      </View>
      {link ? (
        <View
          style={{
            marginTop: 22,
            borderRadius: 22,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            paddingVertical: 14,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            ...shadow('e1'),
          }}>
          <Art source={art.link} size={30} />
          <Text
            numberOfLines={1}
            style={{ flex: 1, ...geist('500'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>
            {link}
          </Text>
          <CopyLink label={copied ? 'Copied' : 'Copy'} onPress={() => void copy()} />
        </View>
      ) : null}
      {detail ? (
        <Text variant="small" style={{ textAlign: 'center', marginTop: 12 }}>
          {detail}
        </Text>
      ) : null}
      {code ? (
        <Text variant="small" style={{ textAlign: 'center', marginTop: 10 }}>
          Or they can type the code <Text style={{ ...geist('700'), fontSize: 13, lineHeight: 18 }}>{spacedCode(code)}</Text>
        </Text>
      ) : null}
    </Screen>
  );
}
