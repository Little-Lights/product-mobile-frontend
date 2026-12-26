import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cancelInvitation, resendInvitation } from '@/api/endpoints/family';
import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { CodeBoxes, CopyLink, SeeChip } from '@/features/family/components/parts';
import { inviteLink, pendingStatus, roleColors, roleLabel, seeChips, spacedCode } from '@/features/family/lib/format';
import { rememberInviteCode, useFamily, useInviteCode, useRefreshFamily } from '@/queries/use-family';
import { queryClient } from '@/queries/client';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

export function PendingInvite() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id ?? 0);
  const { activeChild } = useSession();
  const family = useFamily();
  const cached = useInviteCode(id);
  const refresh = useRefreshFamily();
  const [fresh, setFresh] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<'resend' | 'cancel' | null>(null);
  const [error, setError] = useState('');

  const invite = (family.data?.pending_invites ?? []).find((row) => row.id === id);
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const name = invite?.label?.trim() || invite?.email?.trim() || '';
  const who = firstWord(name) || name;
  const paint = roleColors(invite?.role);
  const code = (invite?.code ?? cached.data ?? '').trim();
  const link = code ? inviteLink(code) : '';
  const loading = family.isPending && !family.data;
  const missing = !loading && !family.isError && !invite;

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    const message = [link, code ? `Code ${code}` : ''].filter(Boolean).join('\n')
      || (invite?.email ? `An invite is waiting at ${invite.email}.` : 'An invite is waiting in your email.');
    const outcome = await shareContent({ message });
    if (outcome === 'copied') toast.show(shareCopiedToast());
    if (outcome === 'failed') toast.show(shareFailedToast());
  };

  const resend = async () => {
    if (busy || id < 1) return;
    setBusy('resend');
    setError('');
    try {
      const next = await resendInvitation(id);
      rememberInviteCode(queryClient, id, next.code);
      setFresh(true);
      refresh(activeChild?.id ?? 0);
      toast.show({
        title: 'New invite sent. The old code stops working.',
        tick: true,
        dock: 'screen',
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (busy || !invite || id < 1) return;
    setBusy('cancel');
    setError('');
    try {
      await cancelInvitation(id);
      rememberInviteCode(queryClient, id, null);
      refresh(activeChild?.id ?? 0);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/family' as Href);
      toast.show({
        title: `Invite to ${who || 'them'} cancelled. Her link no longer works.`,
        tick: true,
        undo: () => {
          void (async () => {
            try {
              const again = await resendInvitation(id);
              rememberInviteCode(queryClient, id, again.code);
              refresh(activeChild?.id ?? 0);
            } catch (caught) {
              toast.show({
                title: caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'),
              });
            }
          })();
        },
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
      setBusy(null);
    }
  };

  return (
    <Screen
      footer={<Button label="Share invite again" icon="share" disabled={!online} onPress={() => void share()} />}>
      <TopBar title="Invite" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family' as Href))} />
      {!online ? <OfflineBanner onRetry={() => void family.refetch()} /> : null}
      {loading ? <SkeletonRows rows={3} /> : null}
      {family.isError && !family.data ? (
        <ErrorState
          title="Invite didn't load"
          body={family.error instanceof ApiError ? messageFor(family.error.code, family.error.message) : messageFor('offline')}
          onRetry={() => void family.refetch()}
        />
      ) : null}
      {missing ? (
        <ErrorState
          title="That invite isn't here"
          body="It may have been cancelled, or she already joined."
          onRetry={() => void family.refetch()}
        />
      ) : null}
      {invite ? (
        <>
          <View style={{ alignItems: 'center', marginTop: 6 }}>
            <Avatar name={name} size={84} fill={paint.bg} ink={paint.fg} />
            <Text style={{ ...geist('600'), fontSize: 22, lineHeight: 28, letterSpacing: -0.6, marginTop: 12, color: parent.color.ink }}>
              {name}
            </Text>
            <Text variant="t2" style={{ marginTop: 2 }}>
              {roleLabel(invite.role)}
              {invite.email ? ` · ${invite.email}` : ''}
            </Text>
            <View
              style={{
                marginTop: 10,
                height: 24,
                paddingHorizontal: 9,
                borderRadius: 999,
                backgroundColor: '#FCF0D2',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}>
              <Icon name="clock-time-2" size={12} color="#83560A" />
              <Text style={{ ...geist('600'), fontSize: 12, lineHeight: 16, color: '#83560A' }}>
                {pendingStatus(invite.expires_at, fresh ? 'pending' : invite.state, fresh)}
              </Text>
            </View>
          </View>

          <View
            style={{
              marginTop: 20,
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              padding: 16,
              ...shadow('e1'),
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="label" style={{ marginBottom: 0 }}>
                Invite code
              </Text>
              {code ? <CopyLink label={copied ? 'Copied' : 'Copy'} onPress={() => void copy()} /> : null}
            </View>
            {code ? <CodeBoxes code={code} /> : null}
            <Text variant="small" style={{ textAlign: 'center', marginTop: 10 }}>
              She can tap the link in her email, or type this code.
            </Text>
            {code ? (
              <Text variant="small" style={{ textAlign: 'center', marginTop: 4 }}>
                {spacedCode(code)}
              </Text>
            ) : null}
          </View>

          <Text variant="label" style={{ marginTop: 18, marginBottom: 8, marginHorizontal: 2 }}>
            What she'll see
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {seeChips(invite.role, childName).map((chip) => (
              <SeeChip key={chip.label} label={chip.label} artKey={chip.art} />
            ))}
          </View>

          <View style={{ marginTop: 18 }}>
            <List>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send a new invite. Gives her another 24 hours"
                disabled={busy != null || !online}
                onPress={() => void resend()}
                style={{
                  minHeight: 54,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: parent.color.border,
                }}>
                <Icon name="resend-refresh" size={20} color={parent.color.ink2} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink }}>
                    {busy === 'resend' ? 'Sending…' : 'Send a new invite'}
                  </Text>
                  <Text variant="t2">Gives her another 24 hours</Text>
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel this invite"
                disabled={busy != null || !online}
                onPress={() => void cancel()}
                style={{
                  minHeight: 54,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}>
                <Icon name="error-x-circle-red" size={20} color={parent.color.dangerInk} />
                <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.dangerInk }}>
                  {busy === 'cancel' ? 'Cancelling…' : 'Cancel this invite'}
                </Text>
              </Pressable>
            </List>
          </View>
          {error ? (
            <Text variant="small" style={{ color: parent.color.dangerInk, marginTop: 12 }}>
              {error}
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
