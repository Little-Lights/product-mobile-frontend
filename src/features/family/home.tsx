import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { approveInviteRequest, declineInviteRequest } from '@/api/endpoints/family';
import { ApiError, messageFor } from '@/api/errors';
import type { FamilyMember, InvitationRead, InviteRequestRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { SettingsAvatar } from '@/components/ll/settings-avatar';
import { IconButton } from '@/components/ui/top-bar';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { List } from '@/components/ui/list';
import { Art, RolePill, art } from '@/features/family/parts';
import { invitedLine, possessive, roleColors, roleLabel, seesLine, askedAgo } from '@/features/family/format';
import { rememberInviteCode, useFamily, useInviteRequests, useRefreshFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { treatsLine, linesFor } from '@/features/child-lines';
import { queryClient } from '@/queries/client';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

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
    },
  } as Href);
}

export function FamilyHome() {
  const router = useRouter();
  const online = useOnline();
  const { me, activeChild } = useSession();
  const family = useFamily();
  const manage = family.data?.can_manage !== false;
  const requests = useInviteRequests(manage && !!family.data);
  const refresh = useRefreshFamily();
  const [busy, setBusy] = useState<{ id: number; kind: 'yes' | 'no' } | null>(null);
  const [cardError, setCardError] = useState('');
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
  const members = family.data?.members ?? [];
  const pending = (family.data?.pending_invites ?? []).filter((row) => row.state === 'pending' || row.state === 'expired');
  const waiting = requests.data?.requests ?? [];
  const loading = family.isPending && !family.data;
  const failed = family.isError && !family.data;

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

  return (
    <Screen tabs>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="display">Family</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton name="history-last-time" label="Activity" />
          <SettingsAvatar />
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
        <View style={{ marginTop: 14 }}>
          <List>
            {members.map((member, index) => (
              <MemberRow
                key={`m-${member.member_id ?? member.user_id ?? index}`}
                member={member}
                mine={member.is_owner === true || (myId > 0 && member.user_id === myId)}
                dayWord={dayWord}
                last={index === members.length - 1 && pending.length === 0}
                onPress={() => {
                  if (member.member_id) {
                    router.push(`/family/member/${member.member_id}` as Href);
                    return;
                  }
                  router.push('/(tabs)/profile' as Href);
                }}
              />
            ))}
            {pending.map((invite, index) => (
              <PendingRow
                key={`p-${invite.id}`}
                invite={invite}
                last={index === pending.length - 1}
                onPress={() => router.push(`/family/pending/${invite.id}` as Href)}
              />
            ))}
          </List>
          {members.length === 0 && pending.length === 0 ? (
            <Text variant="body" style={{ marginTop: 12 }}>
              {childName ? `No one else yet. Invite someone for ${childName}.` : 'No one else yet.'}
            </Text>
          ) : null}
        </View>
      ) : null}

      {!loading && !failed && manage ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Invite someone"
          onPress={() => router.push('/family/invite' as Href)}
          style={{
            marginTop: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: '#CFC6B6',
          }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="plus-2" size={18} color={parent.color.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
              Invite someone
            </Text>
            <Text style={{ fontSize: 13.5, lineHeight: 18, marginTop: 2, color: parent.color.ink2 }}>
              A grandparent, babysitter, therapist or teacher
            </Text>
          </View>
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
            source={require('../../../assets/images/rewards/r-park.png')}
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${roleLabel(member.role)}`}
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
          <RolePill label={roleLabel(member.role)} bg={paint.bg} fg={paint.fg} />
        </View>
        <Text variant="t2">{seesLine(member.role, dayWord)}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={parent.color.ink3} />
    </Pressable>
  );
}

function PendingRow({ invite, last, onPress }: { invite: InvitationRead; last: boolean; onPress: () => void }) {
  const name = invite.label?.trim() || invite.email?.trim() || 'Invite';
  const paint = roleColors(invite.role);
  const detail = invite.state === 'expired' ? 'This invite has run out' : invitedLine(invite.created_at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${roleLabel(invite.role)}. ${detail}`}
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
      <Avatar name={name} size={48} fill={paint.bg} ink={paint.fg} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
            {name}
          </Text>
          <RolePill label={roleLabel(invite.role)} bg={paint.bg} fg={paint.fg} />
        </View>
        <Text variant="t2">{detail}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={parent.color.ink3} />
    </Pressable>
  );
}
