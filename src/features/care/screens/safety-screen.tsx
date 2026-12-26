import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ConfirmDeleteDialog } from '@/features/care/components/confirm-dialog';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { sharedSectionsLine, useLighthouseShares, type ShareRecord } from '@/features/care/stores/lighthouse-store';
import { CarePageHeader, SectionHead } from '@/features/care/components/page-header';
import {
  activeShares,
  shareStatusLine,
  useRevokeShare,
} from '@/features/care/stores/sharing-store';
import { useFamily } from '@/queries/use-family';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const AVATAR_TONES = [
  { fill: '#F7E7DD', ink: '#9A4624' },
  { fill: '#E5EEF6', ink: '#285A86' },
  { fill: '#E2F0E7', ink: '#2A6F4D' },
  { fill: '#ECE8F5', ink: '#4E419C' },
];

function initialsOf(raw: string | null | undefined): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function SafetyScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, ready } = useSession();
  const sharesQuery = useLighthouseShares();
  const familyQuery = useFamily();
  const revoke = useRevokeShare();
  const access = useCareAccess();
  const name = firstWord(activeChild?.name) || 'Child';
  const [pending, setPending] = useState<ShareRecord | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));
  const shares = sharesQuery.data ?? [];
  const live = activeShares(shares);
  const revoked = shares.filter((share) => share.revoked);

  const members = familyQuery.data?.members ?? [];
  const circleShown = members.slice(0, 4);
  const circleOverflow = Math.max(0, members.length - circleShown.length);
  const circleSubtitle =
    members.length > 0
      ? `${members.length} ${members.length === 1 ? 'person' : 'people'} · Manage roles in Family`
      : 'Manage roles in Family';

  if (!ready || (activeChild && sharesQuery.isLoading)) {
    return (
      <Screen>
        <CarePageHeader title="Safety & sharing" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading safety…</Text>
      </Screen>
    );
  }

  if (sharesQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Safety & sharing" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Share links didn't load"
          body="Share links could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void sharesQuery.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <CarePageHeader title="Safety & sharing" childName={name} child={activeChild} onBack={goBack} />

      <SectionHead left="ONGOING APP CARERS" right="Managed in Family" />
      <WhiteCard>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}'s Circle`}
          onPress={() => router.push('/(tabs)/family' as Href)}
          style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {circleShown.length > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              {circleShown.map((member, index) => {
                const tone = AVATAR_TONES[index % AVATAR_TONES.length];
                const mark = initialsOf(member.name || member.email);
                return (
                  <View
                    key={member.member_id ?? member.user_id ?? member.email ?? index}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      marginLeft: index === 0 ? 0 : -8,
                      backgroundColor: tone.fill,
                      borderWidth: 2,
                      borderColor: parent.color.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('700'), fontSize: mark.length > 1 ? 9 : 11, color: tone.ink }}>
                      {mark}
                    </Text>
                  </View>
                );
              })}
              {circleOverflow > 0 ? (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    marginLeft: -8,
                    backgroundColor: parent.color.surface2,
                    borderWidth: 2,
                    borderColor: parent.color.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('700'), fontSize: 9.5, color: parent.color.ink2 }}>
                    {`+${circleOverflow}`}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{name}&apos;s Circle</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
              {circleSubtitle}
            </Text>
          </View>
          <Icon name="chevron-right" size={16} color={parent.color.ink3} />
        </Pressable>
      </WhiteCard>

      <SectionHead left={`ACTIVE SHARED LINKS (${live.length})`} right="Read-only web links" />
      <WhiteCard>
        {live.length ? (
          live.map((share, index) => (
            <View
              key={share.id}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === live.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${share.recipient}. ${sharedSectionsLine(share.sections, activeChild)}`}
                onPress={() => router.push(`/(tabs)/care/share-qr?shareId=${share.id}` as Href)}
                style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{share.recipient}</Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {shareStatusLine(share)}
                </Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {sharedSectionsLine(share.sections, activeChild)}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Revoke ${share.recipient}`}
                onPress={() => setPending(share)}
                style={{
                  height: 32,
                  paddingHorizontal: 12,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: parent.color.danger,
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.danger }}>Revoke</Text>
              </Pressable>
            </View>
          ))
        ) : (
          <View style={{ padding: 14 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              No active share links for {name}.
            </Text>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New share link"
          onPress={() => router.push('/(tabs)/care/share-lighthouse' as Href)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 14,
            borderTopWidth: 1,
            borderTopColor: parent.color.border,
          }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.accent }}>+ New share link</Text>
        </Pressable>
      </WhiteCard>

      {revoked.length ? (
        <WhiteCard>
          {revoked.map((share, index) => (
            <Pressable
              key={share.id}
              accessibilityRole="button"
              accessibilityLabel={`${share.recipient} revoked`}
              onPress={() => router.push(`/(tabs)/care/safety/${share.id}` as Href)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === revoked.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink3 }}>{share.recipient}</Text>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink3 }}>
                {shareStatusLine(share)}
              </Text>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink3 }}>
                {sharedSectionsLine(share.sections, activeChild)}
              </Text>
            </Pressable>
          ))}
        </WhiteCard>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Preview revoked link"
        onPress={() => router.push('/(tabs)/care/safety/revoked' as Href)}
        style={{ marginTop: 10 }}>
        <Text variant="small" style={{ color: parent.color.ink3 }}>
          Preview revoked link
        </Text>
      </Pressable>

      {!isCarer(access) ? (
        <>
          <SectionHead left="ACCESS" />
          <WhiteCard>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Access history"
              onPress={() => router.push('/(tabs)/care/access-history' as Href)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
              <View>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Access history</Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  Who can see Care, and recent activity
                </Text>
              </View>
              <Icon name="chevron-right" size={16} color={parent.color.ink3} />
            </Pressable>
          </WhiteCard>
        </>
      ) : null}

      <SectionHead left="DEVICE PROTECTION" />
      <WhiteCard>
        <ProtectionRow
          title="Face ID to open Care"
          detail="Not available yet. Care opens without a Face ID or fingerprint check."
        />
        <ProtectionRow
          title="Medical info on lock screen"
          detail="Not available yet. The card below is only a preview inside the app."
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Emergency medical card preview"
          onPress={() => router.push('/(tabs)/care/safety/lock-screen-preview' as Href)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 14,
            borderTopWidth: 1,
            borderTopColor: parent.color.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Emergency medical card preview</Text>
          <Icon name="chevron-right" size={16} color={parent.color.ink3} />
        </Pressable>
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
            void revoke.mutateAsync(pending.id).catch((caught) => {
              toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
            });
          }
          setPending(null);
        }}
      />
    </Screen>
  );
}

function ProtectionRow({ title, detail }: { title: string; detail: string }) {
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${title}. ${detail}`}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}>
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{title}</Text>
        <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
          {detail}
        </Text>
      </View>
      <Text style={{ ...geist('600'), fontSize: 12.5, color: parent.color.ink3 }}>Coming soon</Text>
    </View>
  );
}
