import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { shareLinkUrl } from '@/api/endpoints/care-share';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ConfirmDeleteDialog } from '@/features/care/components/confirm-dialog';
import { SectionLabel, WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  SHARE_SECTIONS,
  selectedCount,
  shareSectionTitle,
  useLighthouseShares,
  type ShareRecord,
} from '@/features/care/stores/lighthouse-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useRevokeShare, useUpdateShare } from '@/features/care/stores/sharing-store';
import { Toggle } from '@/features/together/components/together-toggle';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

function statusPill(share: ShareRecord): string {
  if (share.revoked) return 'Revoked';
  if (share.expiry === '24h') return 'Active · Expires in 24 hours';
  if (share.expiry === '7d') return 'Active · Expires in 7 days';
  return 'Active · Until revoked';
}

export function ShareQrScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ shareId?: string }>();
  const { activeChild, ready } = useSession();
  const sharesQuery = useLighthouseShares();
  const update = useUpdateShare();
  const revoke = useRevokeShare();
  const name = firstWord(activeChild?.name) || 'Child';
  const share = sharesQuery.data?.find((row) => row.id === params.shareId);
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/safety' as Href));

  if (sharesQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Share Lighthouse" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <ErrorState
          title="Share link didn't load"
          body="This share link could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void sharesQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && sharesQuery.isLoading)) {
    return (
      <Screen>
        <CarePageHeader title="Share Lighthouse" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading share link…</Text>
      </Screen>
    );
  }

  if (!share) {
    return (
      <Screen>
        <CarePageHeader title="Share Lighthouse" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">This share link could not be found.</Text>
      </Screen>
    );
  }

  const qrValue = share.token ? shareLinkUrl(share.token) : share.url;
  const canShowQr = Boolean(share.url && qrValue);
  const included = SHARE_SECTIONS.filter((row) => share.sections[row.key]);

  const copyLink = async () => {
    if (!qrValue) return;
    await Clipboard.setStringAsync(qrValue, { android: { isSensitive: true } });
    toast.show({ title: 'Link copied', tick: true });
  };

  const shareLink = async () => {
    if (!qrValue) return;
    const outcome = await shareContent({ title: `${name}'s Lighthouse`, message: qrValue, url: qrValue });
    if (outcome === 'copied') toast.show(shareCopiedToast());
    if (outcome === 'failed') toast.show(shareFailedToast());
  };

  return (
    <Screen>
      <CarePageHeader title="Share Lighthouse" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />

      <WhiteCard>
        <View style={{ padding: 20, alignItems: 'center' }}>
          {canShowQr && qrValue ? (
            <View style={{ padding: 12, backgroundColor: parent.color.surface }}>
              <QRCode value={qrValue} size={220} color={parent.color.ink} backgroundColor={parent.color.surface} />
            </View>
          ) : (
            <View style={{ paddingVertical: 12, gap: 8 }}>
              <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink, textAlign: 'center' }}>
                This link was created before QR sharing
              </Text>
              <Text variant="small" style={{ color: parent.color.ink2, textAlign: 'center' }}>
                Create a new share link to show a QR code that opens {name}&apos;s Lighthouse.
              </Text>
              <Button label="Create a new link" onPress={() => router.push('/(tabs)/care/share-lighthouse' as Href)} />
            </View>
          )}
          <Text style={{ ...geist('700'), marginTop: 16, fontSize: 18, color: parent.color.ink, textAlign: 'center' }}>
            {`Scan to open ${name}'s Lighthouse`}
          </Text>
          <View
            style={{
              marginTop: 10,
              height: 28,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: parent.pill.ok.bg,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 12, color: parent.pill.ok.fg }}>{statusPill(share)}</Text>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: parent.color.border }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Included sections" onPress={() => setSheet(true)} style={{ padding: 16 }}>
          <SectionLabel>INCLUDES</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            {included.map((row) => (
              <View
                key={row.key}
                style={{
                  height: 30,
                  paddingHorizontal: 10,
                  borderRadius: 999,
                  backgroundColor: parent.color.surface2,
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink }}>
                  {shareSectionTitle(row.key, activeChild, row.title)}
                </Text>
              </View>
            ))}
          </View>
        </Pressable>
      </WhiteCard>

      {canShowQr ? (
        <View style={{ marginTop: 16, flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label="Copy link" variant="white" onPress={() => void copyLink()} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Share" onPress={() => void shareLink()} />
          </View>
        </View>
      ) : null}

      {!share.revoked ? (
        <View style={{ marginTop: 12 }}>
          <Button
            label="Revoke link now"
            variant="red-soft"
            onPress={() => setConfirm(true)}
            style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
          />
        </View>
      ) : null}

      <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="lock-outline" size={14} color={parent.color.ink3} />
        <Text variant="small" style={{ color: parent.color.ink3 }}>
          You can stop sharing any time.
        </Text>
      </View>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>What this link includes</Text>
        <WhiteCard>
          {SHARE_SECTIONS.map((row, index) => (
            <View
              key={row.key}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderBottomWidth: index === SHARE_SECTIONS.length - 1 ? 0 : 1,
                borderBottomColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
                  {shareSectionTitle(row.key, activeChild, row.title)}
                </Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {row.detail}
                </Text>
              </View>
              <Toggle
                label={row.title}
                value={share.sections[row.key]}
                onChange={(value) => {
                  const next = { ...share.sections, [row.key]: value };
                  if (selectedCount(next) < 1) {
                    toast.show({ title: 'Keep at least one section on this link.' });
                    return;
                  }
                  void update.mutateAsync({ id: share.id, sections: next }).catch((caught) => {
                    toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
                  });
                }}
              />
            </View>
          ))}
        </WhiteCard>
      </BottomSheet>

      <ConfirmDeleteDialog
        visible={confirm}
        title={`Stop sharing with ${share.recipient}?`}
        body="Their link stops working right away."
        keepLabel="Keep sharing"
        deleteLabel="Revoke link now"
        onKeep={() => setConfirm(false)}
        onDelete={() => {
          void revoke.mutateAsync(share.id).catch((caught) => {
            toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
          });
          setConfirm(false);
          goBack();
        }}
      />
    </Screen>
  );
}
