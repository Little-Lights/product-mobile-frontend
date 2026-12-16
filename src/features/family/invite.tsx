import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { createInvitation, type InviteRole } from '@/api/endpoints/family';
import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { Art, Radio, art } from '@/features/family/parts';
import { isEmail } from '@/features/family/format';
import { rememberInviteCode } from '@/queries/use-family';
import { queryClient } from '@/queries/client';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const ROLES: { id: InviteRole; title: string; detail: string; art: keyof typeof art; child?: boolean }[] = [
  { id: 'FAMILY', title: 'Family', detail: 'Grandparents, aunts, uncles', art: 'family' },
  { id: 'CARER', title: 'Babysitter or carer', detail: 'Looks after them now and then', art: 'hold', child: true },
  { id: 'THERAPIST', title: 'Therapist', detail: 'Speech, OT, play', art: 'speech' },
  { id: 'SCHOOL', title: 'School', detail: 'Teachers and support staff', art: 'school' },
];

export function InviteSomeone() {
  const router = useRouter();
  const online = useOnline();
  const { activeChild } = useSession();
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InviteRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const who = firstWord(name);
  const ready = who.length > 0 && isEmail(email) && role != null && online && !busy;

  const send = async () => {
    if (!ready || !role) return;
    setBusy(true);
    setError('');
    try {
      const invite = await createInvitation({
        email: email.trim().toLowerCase(),
        label: name.trim(),
        role,
        child_id: activeChild && activeChild.id > 0 ? activeChild.id : undefined,
      });
      rememberInviteCode(queryClient, invite.id, invite.code);
      router.replace({
        pathname: '/family/sent',
        params: {
          id: String(invite.id),
          email: invite.email ?? email.trim(),
          name: who,
          code: invite.code ?? '',
        },
      } as Href);
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
      setBusy(false);
    }
  };

  return (
    <Screen
      keyboard
      footer={
        <Button label="Next" disabled={!ready} loading={busy} onPress={() => void send()} />
      }>
      <TopBar close onBack={() => router.back()} />
      <Text variant="titleM" style={{ marginTop: 6 }}>
        Who are you inviting?
      </Text>
      {!online ? <View style={{ marginTop: 14 }}><OfflineBanner /></View> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <View style={{ flex: 1 }}>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder="Name"
            autoCapitalize="words"
            textContentType="name"
            autoComplete="name"
            maxLength={80}
          />
        </View>
        <View style={{ flex: 1.6 }}>
          <TextField
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            fontSize={15}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
          />
        </View>
      </View>
      <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
        {who ? `How does ${who} help?` : 'How do they help?'}
      </Text>
      <View style={{ gap: 8 }}>
        {ROLES.map((item) => {
          const on = role === item.id;
          const detail = item.child ? `Looks after ${childName || 'them'} now and then` : item.detail;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${item.title}. ${detail}`}
              onPress={() => setRole(item.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 20,
                backgroundColor: parent.color.surface,
                borderWidth: 1.5,
                borderColor: on ? parent.color.ink : parent.color.border,
                ...shadow(on ? 'e2' : 'e1'),
              }}>
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 13,
                  backgroundColor: '#F3EADC',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Art source={art[item.art]} size={42} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
                  {item.title}
                </Text>
                <Text style={{ fontSize: 13, lineHeight: 18, marginTop: 1, color: parent.color.ink2 }}>{detail}</Text>
              </View>
              <Radio on={on} />
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="small" style={{ color: parent.color.dangerInk, marginTop: 12 }}>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
