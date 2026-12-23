import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ConfirmDeleteDialog } from '@/features/care/confirm-dialog';
import { isCarer, useCareAccess } from '@/features/care/carer-access';
import { WhiteCard } from '@/features/care/lighthouse-parts';
import { sharedSectionsLine, useLighthouseShares, type ShareRecord } from '@/features/care/lighthouse-store';
import { CarePageHeader, SectionHead } from '@/features/care/page-header';
import {
  activeShares,
  shareStatusLine,
  useRevokeShare,
  useSaveSharingSettings,
  useSharingSettings,
} from '@/features/care/sharing-store';
import { Toggle } from '@/features/together/toggle';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const CIRCLE = [
  { mark: 'S', fill: '#F7E7DD', ink: '#9A4624' },
  { mark: 'D', fill: '#E5EEF6', ink: '#285A86' },
  { mark: 'GJ', fill: '#E2F0E7', ink: '#2A6F4D' },
  { mark: 'D', fill: '#ECE8F5', ink: '#4E419C' },
];

export function SafetyScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, ready } = useSession();
  const sharesQuery = useLighthouseShares();
  const settingsQuery = useSharingSettings();
  const saveSettings = useSaveSharingSettings();
  const revoke = useRevokeShare();
  const access = useCareAccess();
  const name = firstWord(activeChild?.name) || 'Child';
  const [pending, setPending] = useState<ShareRecord | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));
  const settings = settingsQuery.data;
  const shares = sharesQuery.data ?? [];
  const live = activeShares(shares);
  const revoked = shares.filter((share) => share.revoked);

  const patch = (partial: Partial<NonNullable<typeof settings>>) => {
    if (!settings) return;
    void saveSettings.mutateAsync({ ...settings, ...partial }).catch((caught) => {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    });
  };

  if (!ready || !settings || (activeChild && sharesQuery.isLoading)) {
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

      {isCarer(access) ? (
        <View
          style={{
            marginTop: 8,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.successSoft,
            borderWidth: 1,
            borderColor: '#C9E2D3',
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.success }}>
            Previewing as {access.name}
          </Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.success }}>
            Turn this off to return to parent sharing controls.
          </Text>
        </View>
      ) : null}

      <SectionHead left="ONGOING APP CARERS" right="Managed in Family" />
      <WhiteCard>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}'s Circle`}
          onPress={() => router.push('/(tabs)/family' as Href)}
          style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', width: 78 }}>
            {CIRCLE.map((person, index) => (
              <View
                key={`${person.mark}-${index}`}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  marginLeft: index === 0 ? 0 : -8,
                  backgroundColor: person.fill,
                  borderWidth: 2,
                  borderColor: parent.color.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('700'), fontSize: person.mark.length > 1 ? 9 : 11, color: person.ink }}>
                  {person.mark}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{name}&apos;s Circle</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
              Manage roles in Family
            </Text>
          </View>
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
        <SettingRow
          title="Face ID to open Care"
          detail="Protects documents, notes & medical edits"
          value={settings.faceIdCare}
          onChange={(faceIdCare) => patch({ faceIdCare })}
        />
        <SettingRow
          title="Medical info on lock screen"
          detail="Allergies & emergency steps if phone is locked"
          value={settings.lockScreenMedical}
          onChange={(lockScreenMedical) => patch({ lockScreenMedical })}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview lock-screen medical card"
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
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Preview lock-screen medical card</Text>
          <Icon name="chevron-right" size={16} color={parent.color.ink3} />
        </Pressable>
      </WhiteCard>

      <SectionHead left="TESTING" />
      <WhiteCard>
        <SettingRow
          title="Preview as Carer (Gran Jo)"
          detail="View care & log medicines · Cannot edit medical info"
          value={settings.previewAsCarer}
          onChange={(previewAsCarer) => patch({ previewAsCarer })}
        />
        <SettingRow
          title="Simulate offline"
          detail="Show Care offline banners and saved-on-phone states"
          value={settings.simulateOffline}
          onChange={(simulateOffline) => patch({ simulateOffline })}
          last
        />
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

function SettingRow({
  title,
  detail,
  value,
  onChange,
  last,
}: {
  title: string;
  detail: string;
  value: boolean;
  onChange: (next: boolean) => void;
  last?: boolean;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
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
      <Toggle value={value} onChange={onChange} label={title} />
    </View>
  );
}
