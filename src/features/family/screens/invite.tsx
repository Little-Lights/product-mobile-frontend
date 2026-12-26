import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { createInvitation, type InviteRole } from '@/api/endpoints/family';
import { ApiError, messageFor } from '@/api/errors';
import type { InvitationRead } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { Art, Radio, art } from '@/features/family/components/parts';
import { inviteLink, isEmail } from '@/features/family/lib/format';
import { rememberInviteCode, useRefreshFamily } from '@/queries/use-family';
import { queryClient } from '@/queries/client';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

const ROLES: { id: InviteRole; title: string; detail: string; art: keyof typeof art }[] = [
  { id: 'PARENT', title: 'Parent', detail: 'Co-parent — full access', art: 'family' },
  { id: 'FAMILY', title: 'Family', detail: 'View day, care & notes', art: 'hold' },
  { id: 'CARER', title: 'Carer', detail: 'Routines & log medicines', art: 'calendar' },
  { id: 'THERAPIST', title: 'Therapist', detail: 'Shared care', art: 'speech' },
  { id: 'SCHOOL', title: 'School', detail: 'Shared Lighthouse', art: 'school' },
];

export function InviteSomeone() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const refresh = useRefreshFamily();
  const { activeChild } = useSession();
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InviteRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<InvitationRead | null>(null);
  const [copied, setCopied] = useState(false);
  const who = firstWord(name);
  const ready = who.length > 0 && isEmail(email) && role != null && online && !busy;
  const code = created?.code?.trim() ?? '';
  const link = created?.link?.trim() || (code ? inviteLink(code) : '');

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
      refresh(activeChild?.id ?? 0);
      setCreated(invite);
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    const message = [link, code ? `Code ${code}` : ''].filter(Boolean).join('\n') || `An invite is waiting at ${email.trim()}.`;
    const outcome = await shareContent({ message });
    if (outcome === 'copied') toast.show(shareCopiedToast());
    if (outcome === 'failed') toast.show(shareFailedToast());
  };

  if (created) {
    return (
      <Screen
        footer={<Button label="Share invite link" icon="share" onPress={() => void share()} />}>
        <TopBar title="Invite someone" onBack={() => router.back()} />
        <Text variant="label" style={{ marginTop: 10, marginBottom: 8, marginHorizontal: 2 }}>
          INVITE CODE
        </Text>
        <WhiteCard>
          <View style={{ paddingVertical: 22, paddingHorizontal: 16, alignItems: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 34, lineHeight: 40, letterSpacing: 1.2, color: parent.color.ink }}>
              {code || '—'}
            </Text>
            {code ? (
              <View style={{ marginTop: 14 }}>
                <Button label={copied ? 'Copied' : 'Copy code'} variant="white" size="sm" onPress={() => void copyCode()} />
              </View>
            ) : null}
          </View>
        </WhiteCard>
        {created.detail ? (
          <Text variant="small" style={{ marginTop: 12, textAlign: 'center' }}>
            {created.detail}
          </Text>
        ) : null}
        <Text variant="small" style={{ marginTop: 8, textAlign: 'center' }}>
          {created.email ? `Sent to ${created.email}. ` : ''}
          {childName ? `They join ${childName}'s circle with this code.` : 'They join with this code.'}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      keyboard
      footer={<Button label="Send invite" disabled={!ready} loading={busy} onPress={() => void send()} />}>
      <TopBar title="Invite someone" onBack={() => router.back()} />
      {!online ? <View style={{ marginTop: 14 }}><OfflineBanner /></View> : null}
      <View style={{ marginTop: 10 }}>
        <WhiteCard>
          <View
            style={{
              minHeight: 54,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderBottomWidth: 1,
              borderBottomColor: parent.color.border,
            }}>
            <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink, width: 64 }}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name"
              placeholderTextColor={parent.color.ink3}
              autoCapitalize="words"
              textContentType="name"
              autoComplete="name"
              maxLength={80}
              style={{ flex: 1, ...geist('500'), fontSize: 15.5, color: parent.color.ink, textAlign: 'right', paddingVertical: 14 }}
            />
          </View>
          <View style={{ minHeight: 54, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink, width: 64 }}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={parent.color.ink3}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={254}
              style={{ flex: 1, ...geist('500'), fontSize: 15.5, color: parent.color.ink, textAlign: 'right', paddingVertical: 14 }}
            />
          </View>
        </WhiteCard>
      </View>
      <Text variant="label" style={{ marginTop: 18, marginBottom: 8, marginHorizontal: 2 }}>
        CHOOSE ROLE
      </Text>
      <WhiteCard>
        {ROLES.map((item, index) => {
          const on = role === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${item.title}. ${item.detail}`}
              onPress={() => setRole(item.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 12,
                paddingHorizontal: 14,
                backgroundColor: on ? parent.color.accentSoft : 'transparent',
                borderBottomWidth: index === ROLES.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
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
                <Text
                  style={{
                    ...geist('600'),
                    fontSize: 15.5,
                    lineHeight: 20,
                    letterSpacing: -0.2,
                    color: on ? parent.color.accent : parent.color.ink,
                  }}>
                  {item.title}
                </Text>
                <Text style={{ fontSize: 13, lineHeight: 18, marginTop: 1, color: parent.color.ink2 }}>{item.detail}</Text>
              </View>
              <Radio on={on} />
            </Pressable>
          );
        })}
      </WhiteCard>
      {error ? (
        <Text variant="small" style={{ color: parent.color.dangerInk, marginTop: 12 }}>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
