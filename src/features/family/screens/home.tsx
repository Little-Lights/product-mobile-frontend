import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  approveInviteRequest,
  cancelInvitation,
  declineInviteRequest,
  leaveFamily,
  resendInvitation,
} from '@/api/endpoints/family';
import { ApiError, messageFor } from '@/api/errors';
import type { FamilyMember, InvitationRead, InviteRequestRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NotificationBell } from '@/features/notifications/components/bell';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { SwitchChildSheet } from '@/features/child/components/switch-sheet';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { Art, RolePill, art } from '@/features/family/components/parts';
import {
  circleRolePill,
  inviteLink,
  pendingInviteLine,
  possessive,
  roleColors,
  seesLine,
  askedAgo,
} from '@/features/family/lib/format';
import { rememberInviteCode, useFamily, useInviteRequests, useRefreshFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { useToast } from '@/components/ui/toast';
import { treatsLine, linesFor } from '@/utils/child-lines';
import { queryClient } from '@/queries/client';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';
import { mediaUrl } from '@/utils/media';

function openSent(
  router: ReturnType<typeof useRouter>,
  invite: InvitationRead,
  name: string,
) {
  rememberInviteCode(queryClient, invite.id, invite.code);
  router.push({
    pathname: '/family/sent',
    params: {
      id: String(invite.id),
      email: invite.email ?? '',
      name,
      code: invite.code ?? '',
      detail: invite.detail ?? '',
    },
  } as Href);
}

export function FamilyHome() {
  const router = useRouter();
  const online = useOnline();
  const toast = useToast();
  const { me, activeChild, children, setActiveChildId, refreshChildren } = useSession();
  const family = useFamily();
  const manage = family.data?.can_manage !== false;
  const requests = useInviteRequests(manage && !!family.data);
  const refresh = useRefreshFamily();
  const [busy, setBusy] = useState<{ id: number; kind: 'yes' | 'no' } | null>(null);
  const [inviteBusy, setInviteBusy] = useState<{ id: number; kind: 'share' | 'cancel' | 'resend' } | null>(null);
  const [cardError, setCardError] = useState('');
  const [switching, setSwitching] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const refetchFamily = family.refetch;
  const refetchRequests = requests.refetch;

  const canAsk = family.data?.can_manage !== false && !!family.data;

  useFocusEffect(
    useCallback(() => {
      void refetchFamily();
      if (canAsk) void refetchRequests();
    }, [canAsk, refetchFamily, refetchRequests]),
  );

  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, childName);
  const dayWord = words.cap;
  const myId = me?.user.id ?? 0;
  const myEmail = me?.user.email?.trim().toLowerCase() ?? '';
  const members = family.data?.members ?? [];
  const pending = (family.data?.pending_invites ?? []).filter((row) => row.state === 'pending' || row.state === 'expired');
  const waiting = requests.data?.requests ?? [];
  const loading = family.isPending && !family.data;
  const failed = family.isError && !family.data;
  const canLeave = Boolean(family.data && family.data.profile_id > 0 && family.data.my_role && family.data.my_role !== 'owner');

  const onLeaveFamily = async () => {
    const profileId = family.data?.profile_id ?? 0;
    if (leaving || profileId < 1) return;
    setLeaving(true);
    setCardError('');
    try {
      await leaveFamily(profileId);
      setConfirmLeave(false);
      await queryClient.invalidateQueries({ queryKey: keys.family });
      await queryClient.invalidateQueries({ queryKey: keys.children });
      const remaining = await refreshChildren();
      toast.show({ title: 'You left the family', tick: true });
      if (remaining.length > 0) {
        setActiveChildId(remaining[0].id);
      } else {
        setActiveChildId(0);
        router.replace('/(invite)/join' as Href);
      }
    } catch (error) {
      setCardError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('offline'));
    } finally {
      setLeaving(false);
    }
  };

  const onApprove = async (row: InviteRequestRead) => {
    if (busy) return;
    setBusy({ id: row.id, kind: 'yes' });
    setCardError('');
    try {
      const name = row.requester_name?.trim() || firstWord(row.requester_email) || 'them';
      const result = await approveInviteRequest(row.id, {
        role: 'FAMILY',
        label: row.requester_name?.trim() || undefined,
        ...(activeChild && activeChild.id > 0 ? { child_id: activeChild.id } : {}),
      });
      refresh(activeChild?.id ?? 0);
      openSent(router, result.invitation, firstWord(name) || name);
    } catch (error) {
      setCardError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('offline'));
    } finally {
      setBusy(null);
    }
  };

  const onDecline = async (row: InviteRequestRead) => {
    if (busy) return;
    setBusy({ id: row.id, kind: 'no' });
    setCardError('');
    try {
      await declineInviteRequest(row.id);
      refresh(activeChild?.id ?? 0);
    } catch (error) {
      setCardError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('offline'));
    } finally {
      setBusy(null);
    }
  };

  const shareInvite = async (invite: InvitationRead) => {
    const code = invite.code?.trim() ?? '';
    const link = invite.link?.trim() || (code ? inviteLink(code) : '');
    const message = [link, code ? `Code ${code}` : ''].filter(Boolean).join('\n') || 'An invite is waiting in your email.';
    const outcome = await shareContent({ message });
    if (outcome === 'copied') toast.show(shareCopiedToast());
    if (outcome === 'failed') toast.show(shareFailedToast());
  };

  const cancelInvite = async (invite: InvitationRead) => {
    if (inviteBusy) return;
    setInviteBusy({ id: invite.id, kind: 'cancel' });
    setCardError('');
    try {
      await cancelInvitation(invite.id);
      rememberInviteCode(queryClient, invite.id, null);
      refresh(activeChild?.id ?? 0);
    } catch (error) {
      setCardError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('offline'));
    } finally {
      setInviteBusy(null);
    }
  };

  const resendInvite = async (invite: InvitationRead) => {
    if (inviteBusy) return;
    setInviteBusy({ id: invite.id, kind: 'resend' });
    setCardError('');
    try {
      const next = await resendInvitation(invite.id);
      rememberInviteCode(queryClient, invite.id, next.code);
      refresh(activeChild?.id ?? 0);
    } catch (error) {
      setCardError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('offline'));
    } finally {
      setInviteBusy(null);
    }
  };

  return (
    <Screen tabs>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="display">Family</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {activeChild ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={childName || 'Child'}
              onPress={() => setSwitching(true)}
              style={{
                height: 38,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingLeft: 5,
                paddingRight: 10,
                ...shadow('e1'),
              }}>
              <Avatar uri={mediaUrl(activeChild.avatar_url)} name={childName} size={24} />
              <Text style={{ ...geist('600'), fontSize: 14, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
                {childName}
              </Text>
              <Icon name="chevron-down" size={13} color={parent.color.ink3} />
            </Pressable>
          ) : null}
          <NotificationBell />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <Art source={art.family} size={76} />
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('600'), fontSize: 20, lineHeight: 25, letterSpacing: -0.5, color: parent.color.ink }}>
            {childName ? `${possessive(childName)} circle` : 'Your circle'}
          </Text>
          <Text variant="small" style={{ marginTop: 2 }}>
            The people who help. Each one sees only what you choose.
          </Text>
        </View>
      </View>

      {!online ? <View style={{ marginTop: 14 }}><OfflineBanner onRetry={() => void family.refetch()} /></View> : null}
      {loading ? <View style={{ marginTop: 14 }}><SkeletonRows rows={4} /></View> : null}
      {failed ? (
        <View style={{ marginTop: 14 }}>
          <ErrorState
            title="Family didn't load"
            body={
              family.error instanceof ApiError
                ? messageFor(family.error.code, family.error.message)
                : messageFor('offline')
            }
            onRetry={() => void family.refetch()}
          />
        </View>
      ) : null}

      {!loading && !failed && manage
        ? waiting.map((row) => {
            const name = row.requester_name?.trim() || 'Someone';
            const when = askedAgo(row.created_at);
            const email = row.requester_email?.trim() ?? '';
            return (
              <View
                key={row.id}
                style={{
                  marginTop: 14,
                  borderRadius: 22,
                  backgroundColor: parent.color.surface,
                  borderWidth: 2,
                  borderColor: '#F2C25B',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  ...shadow('e1'),
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar name={name} size={44} fill="#E2EEF8" ink="#285A86" />
                  <View style={{ flex: 1 }}>
                    <Text variant="t1">{name} wants to join</Text>
                    <Text variant="t2">
                      {email}
                      {when ? ` · ${when}` : ''}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Decline"
                      variant="secondary"
                      size="sm"
                      disabled={busy != null || !online}
                      loading={busy?.id === row.id && busy.kind === 'no'}
                      onPress={() => void onDecline(row)}
                      style={{ alignSelf: 'stretch', paddingHorizontal: 12 }}
                    />
                  </View>
                  <View style={{ flex: 1.55 }}>
                    <Button
                      label="Approve and invite"
                      size="sm"
                      disabled={busy != null || !online}
                      loading={busy?.id === row.id && busy.kind === 'yes'}
                      onPress={() => void onApprove(row)}
                      style={{ alignSelf: 'stretch', paddingHorizontal: 12 }}
                    />
                  </View>
                </View>
              </View>
            );
          })
        : null}
      {cardError ? (
        <Text variant="small" style={{ color: parent.color.dangerInk, marginTop: 8 }}>
          {cardError}
        </Text>
      ) : null}

      {!loading && !failed ? (
        <View style={{ marginTop: 18 }}>
          <Text variant="label" style={{ marginBottom: 8, marginHorizontal: 2 }}>
            {childName ? `${childName.toUpperCase()}'S CIRCLE` : 'CIRCLE'}
          </Text>
          <WhiteCard>
            {members.map((member, index) => (
              <MemberRow
                key={`m-${member.member_id ?? member.user_id ?? index}`}
                member={member}
                mine={
                  (myId > 0 && member.user_id === myId) ||
                  (!!myEmail && member.email?.trim().toLowerCase() === myEmail)
                }
                dayWord={dayWord}
                last={index === members.length - 1}
                onPress={() => {
                  if (member.member_id) {
                    router.push(`/family/member/${member.member_id}` as Href);
                    return;
                  }
                  router.push('/(tabs)/profile' as Href);
                }}
              />
            ))}
          </WhiteCard>
          {members.length === 0 ? (
            <Text variant="body" style={{ marginTop: 12 }}>
              {childName ? `No one else yet. Invite someone for ${childName}.` : 'No one else yet.'}
            </Text>
          ) : null}

          {pending.length > 0 ? (
            <View style={{ marginTop: 18 }}>
              <Text variant="label" style={{ marginBottom: 8, marginHorizontal: 2 }}>
                PENDING INVITES
              </Text>
              <WhiteCard>
                {pending.map((invite, index) => (
                  <PendingRow
                    key={`p-${invite.id}`}
                    invite={invite}
                    last={index === pending.length - 1}
                    busy={inviteBusy?.id === invite.id ? inviteBusy.kind : null}
                    disabled={inviteBusy != null || !online}
                    onPress={() => router.push(`/family/pending/${invite.id}` as Href)}
                    onShare={() => void shareInvite(invite)}
                    onCancel={() => void cancelInvite(invite)}
                    onResend={() => void resendInvite(invite)}
                  />
                ))}
              </WhiteCard>
            </View>
          ) : null}
        </View>
      ) : null}

      {!loading && !failed && manage ? (
        <View style={{ marginTop: 16 }}>
          <Button label="+ Invite someone" disabled={!online} onPress={() => router.push('/family/invite' as Href)} />
        </View>
      ) : null}
      {!loading && !failed ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Join a family"
          onPress={() => router.push('/(invite)/join' as Href)}
          style={{ marginTop: 14, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ fontSize: 15, lineHeight: 21, color: parent.color.ink3, textAlign: 'center' }}>
            Have an invite code?{' '}
            <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 21, color: parent.color.accent }}>Join a family</Text>
          </Text>
        </Pressable>
      ) : null}
      {activeChild ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Rewards"
          onPress={() => router.push('/family/rewards' as Href)}
          style={{
            marginTop: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderRadius: 20,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <Image
            source={require('../../../../assets/optimized/rewards/r-park.webp')}
            style={{ width: 38, height: 38, borderRadius: 12 }}
            contentFit="cover"
          />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
              Rewards
            </Text>
            <Text style={{ fontSize: 13.5, lineHeight: 18, marginTop: 2, color: parent.color.ink2 }}>{treatsLine(words)}</Text>
          </View>
          <Icon name="chevron-right" size={18} color={parent.color.ink3} />
        </Pressable>
      ) : null}

      {!loading && !failed && canLeave ? (
        confirmLeave ? (
          <View
            style={{
              marginTop: 16,
              borderRadius: 20,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              padding: 16,
              gap: 10,
              ...shadow('e1'),
            }}>
            <Text style={{ ...geist('600'), fontSize: 16, lineHeight: 21, color: parent.color.ink }}>
              Leave this family?
            </Text>
            <Text variant="t2">
              {childName
                ? `You will stop seeing ${possessive(childName)} day, Care, and notes unless someone invites you again.`
                : 'You will stop seeing this family unless someone invites you again.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Stay"
                  variant="secondary"
                  size="sm"
                  disabled={leaving}
                  onPress={() => setConfirmLeave(false)}
                  style={{ alignSelf: 'stretch' }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Leave family"
                  size="sm"
                  disabled={leaving || !online}
                  loading={leaving}
                  onPress={() => void onLeaveFamily()}
                  style={{ alignSelf: 'stretch', backgroundColor: parent.color.dangerInk }}
                />
              </View>
            </View>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Leave family"
            disabled={!online || leaving}
            onPress={() => setConfirmLeave(true)}
            style={{
              marginTop: 14,
              height: 46,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}>
            <Icon name="remove-person-red" size={18} color={parent.color.dangerInk} />
            <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.dangerInk }}>
              Leave family
            </Text>
          </Pressable>
        )
      ) : null}

      <SwitchChildSheet
        visible={switching}
        kids={children}
        activeId={activeChild?.id ?? 0}
        onClose={() => setSwitching(false)}
        onPick={(child) => {
          setActiveChildId(child.id);
          setSwitching(false);
        }}
        onAdd={() => {
          setSwitching(false);
          router.push({ pathname: '/settings/add-child', params: { from: 'family' } });
        }}
      />
    </Screen>
  );
}

function MemberRow({
  member,
  mine,
  dayWord,
  last,
  onPress,
}: {
  member: FamilyMember;
  mine: boolean;
  dayWord: string;
  last: boolean;
  onPress: () => void;
}) {
  const name = mine ? 'You' : member.name?.trim() || member.label?.trim() || member.email?.trim() || 'Family';
  const paint = roleColors(member.role);
  const pill = circleRolePill(member.role, mine && member.is_owner === true);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${pill}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 66,
        paddingVertical: 9,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        backgroundColor: pressed ? parent.color.surface2 : 'transparent',
      })}>
      <Avatar name={mine ? member.name || 'You' : name} size={48} fill={paint.bg} ink={paint.fg} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
            {name}
          </Text>
          <RolePill label={pill} bg={paint.bg} fg={paint.fg} />
        </View>
        <Text variant="t2">{seesLine(member.role, dayWord)}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={parent.color.ink3} />
    </Pressable>
  );
}

function PendingRow({
  invite,
  last,
  busy,
  disabled,
  onPress,
  onShare,
  onCancel,
  onResend,
}: {
  invite: InvitationRead;
  last: boolean;
  busy: 'share' | 'cancel' | 'resend' | null;
  disabled: boolean;
  onPress: () => void;
  onShare: () => void;
  onCancel: () => void;
  onResend: () => void;
}) {
  const name = invite.label?.trim() || invite.email?.trim() || 'Invite';
  const expired = invite.state === 'expired';
  const detail = pendingInviteLine(invite.role, invite.expires_at, invite.state);
  return (
    <View
      style={{
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${detail}`}
        onPress={onPress}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 13,
          backgroundColor: pressed ? parent.color.surface2 : 'transparent',
        })}>
        <Avatar name={name} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
            {name}
          </Text>
          <Text variant="t2">{detail}</Text>
        </View>
        <Icon name="chevron-right" size={16} color={parent.color.ink3} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, paddingLeft: 61 }}>
        {expired ? (
          <Button
            label="Resend"
            variant="white"
            size="xs"
            disabled={disabled}
            loading={busy === 'resend'}
            onPress={onResend}
          />
        ) : (
          <>
            <Button
              label="Share"
              size="xs"
              disabled={disabled}
              loading={busy === 'share'}
              onPress={onShare}
            />
            <Button
              label="Cancel"
              variant="white"
              size="xs"
              disabled={disabled}
              loading={busy === 'cancel'}
              onPress={onCancel}
            />
          </>
        )}
      </View>
    </View>
  );
}
