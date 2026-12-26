import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getAccessHistory } from '@/api/endpoints/care-access-history';
import { ApiError, messageFor } from '@/api/errors';
import type { AccessHistoryRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { careArt } from '@/features/care/lib/art';
import { ConfirmDeleteDialog } from '@/features/care/components/confirm-dialog';
import { SectionLabel, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useRevokeShare } from '@/features/care/stores/sharing-store';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';
import { parseApiDate } from '@/utils/when';

type ShareLink = Extract<AccessHistoryRead['active_links'][number], { type: 'share' }>;
type MemberLink = Extract<AccessHistoryRead['active_links'][number], { type: 'member' }>;

function isShare(row: AccessHistoryRead['active_links'][number]): row is ShareLink {
  return row.type === 'share';
}

function isMember(row: AccessHistoryRead['active_links'][number]): row is MemberLink {
  return row.type === 'member';
}

function activityWhen(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = parseApiDate(iso);
  if (!date) return iso;
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate();
  if (sameDay) return `Today, ${time}`;
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const wasYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (wasYesterday) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
}

function sharePill(row: ShareLink): string {
  const views = row.view_count ?? 0;
  if (!views) return 'Active · Not opened yet';
  return `Active · ${views} view${views === 1 ? '' : 's'}`;
}

export function AccessHistoryScreen() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const { activeChild, ready } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || 'Child';
  const query = useQuery({
    queryKey: keys.accessHistory(childId),
    queryFn: ({ signal }) => getAccessHistory(childId, signal),
    enabled: childId > 0,
  });
  const revoke = useRevokeShare();
  const [pending, setPending] = useState<ShareLink | null>(null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/safety' as Href));

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Access history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <ErrorState
          title="Access history didn't load"
          body="Access history could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !query.data)) {
    return (
      <Screen>
        <CarePageHeader title="Access history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading access history…</Text>
      </Screen>
    );
  }

  if (!activeChild || !query.data) {
    return (
      <Screen>
        <CarePageHeader title="Access history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Choose a child to open Access history.</Text>
      </Screen>
    );
  }

  const record = query.data;
  const shares = record.active_links.filter(isShare);
  const members = record.active_links.filter(isMember);

  return (
    <Screen>
      <CarePageHeader title="Access history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />

      <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>ACTIVE LINKS</Text>
        <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{`${record.active_count} active`}</Text>
      </View>
      <WhiteCard>
        {shares.length || members.length ? (
          <>
            {shares.map((row, index) => (
              <View
                key={`share-${row.id}`}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderBottomWidth: index === shares.length - 1 && members.length === 0 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}>
                <Image source={careArt.passport} style={{ width: 36, height: 36 }} contentFit="contain" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={row.recipient}
                  onPress={() => router.push(`/(tabs)/care/share-qr?shareId=${row.id}` as Href)}
                  style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{row.recipient}</Text>
                  <View
                    style={{
                      marginTop: 6,
                      alignSelf: 'flex-start',
                      height: 24,
                      paddingHorizontal: 8,
                      borderRadius: 999,
                      backgroundColor: parent.pill.ok.bg,
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 11, color: parent.pill.ok.fg }}>{sharePill(row)}</Text>
                  </View>
                </Pressable>
                {row.can_revoke !== false ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Revoke ${row.recipient}`}
                    onPress={() => setPending(row)}
                    style={{
                      height: 32,
                      paddingHorizontal: 12,
                      borderRadius: 999,
                      backgroundColor: '#FDF1EE',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.dangerInk }}>Revoke</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
            {members.map((row, index) => (
              <Pressable
                key={`member-${row.member_id}`}
                accessibilityRole="button"
                accessibilityLabel={row.name || 'Circle member'}
                onPress={() => router.push(`/family/member/${row.member_id}` as Href)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderBottomWidth: index === members.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}>
                <Avatar uri={mediaUrl(row.avatar_url)} name={row.name} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{row.name || 'Circle member'}</Text>
                  <View
                    style={{
                      marginTop: 6,
                      alignSelf: 'flex-start',
                      height: 24,
                      paddingHorizontal: 8,
                      borderRadius: 999,
                      backgroundColor: parent.pill.ok.bg,
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 11, color: parent.pill.ok.fg }}>
                      {`Family · ${row.access_label || 'Full view'}`}
                    </Text>
                  </View>
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
            ))}
          </>
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              No active links or circle members yet.
            </Text>
          </View>
        )}
      </WhiteCard>

      <SectionLabel>RECENT ACTIVITY</SectionLabel>
      <WhiteCard>
        {record.recent_activity.length ? (
          record.recent_activity.map((row, index) => (
            <View
              key={String(row.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === record.recent_activity.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 10,
              }}>
              {row.actor_avatar ? (
                <Avatar uri={mediaUrl(row.actor_avatar)} name={row.actor_name} size={36} />
              ) : (
                <Image source={careArt.note} style={{ width: 36, height: 36 }} contentFit="contain" />
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>{row.title}</Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink3 }}>
                  {activityWhen(row.created_at)}
                </Text>
                {row.detail ? (
                  <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                    {row.detail}
                  </Text>
                ) : null}
              </View>
            </View>
          ))
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              No recent activity yet.
            </Text>
          </View>
        )}
      </WhiteCard>

      <ConfirmDeleteDialog
        visible={Boolean(pending)}
        title={pending ? `Stop sharing with ${pending.recipient}?` : 'Stop sharing?'}
        body="Their link stops working right away."
        keepLabel="Keep sharing"
        deleteLabel="Revoke"
        onKeep={() => setPending(null)}
        onDelete={() => {
          if (pending) {
            void revoke
              .mutateAsync(String(pending.id))
              .then(() => client.invalidateQueries({ queryKey: keys.accessHistory(childId) }))
              .catch((caught) => {
                toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
              });
          }
          setPending(null);
        }}
      />
    </Screen>
  );
}
