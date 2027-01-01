import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import {
  CURRENT_PRIVACY_POLICY_VERSION,
  exportFamily,
  getAccountConsent,
  saveAccountConsent,
} from '@/api/endpoints/account';
import { deleteChild } from '@/api/endpoints/children';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { linesFor } from '@/utils/child-lines';
import { DeleteAccountSheet } from '@/features/profile/components/delete-sheet';
import { InfoRow, SectionLabel, ToggleRow } from '@/features/profile/components/parts';
import { keys } from '@/queries/keys';
import { useFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import { PRIVACY_POLICY_URL } from '@/constants/legal';
import { openUrl } from '@/utils/open-url';
import { shareContent } from '@/utils/share';
import { parseApiDate } from '@/utils/when';

function formatAgreedDate(iso: string | null | undefined): string {
  const parsed = parseApiDate(iso);
  if (!parsed) return '';
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function PrivacyScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { activeChild, refreshChildren, setActiveChildId, children } = useSession();
  const family = useFamily();
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || 'this child';
  const [downloading, setDownloading] = useState(false);
  const [confirmChild, setConfirmChild] = useState(false);
  const [deletingChild, setDeletingChild] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [updatesDraft, setUpdatesDraft] = useState<boolean | null>(null);
  const consent = useQuery({
    queryKey: keys.accountConsent,
    queryFn: ({ signal }) => getAccountConsent(signal),
    retry: false,
  });
  const productUpdatesOn = updatesDraft ?? consent.data?.product_updates_agreed ?? false;
  const agreedDate = formatAgreedDate(consent.data?.privacy_accepted_at ?? consent.data?.terms_accepted_at);
  const policyVersion = consent.data?.privacy_policy_version ?? consent.data?.current_policy_version ?? CURRENT_PRIVACY_POLICY_VERSION;

  const recordAgreement = async () => {
    if (savingConsent || !online) return;
    setSavingConsent(true);
    try {
      const saved = await saveAccountConsent({
        privacy_policy_version: CURRENT_PRIVACY_POLICY_VERSION,
        terms_agreed: true,
        privacy_agreed: true,
        data_processing_agreed: true,
      });
      queryClient.setQueryData(keys.accountConsent, saved);
      toast.show({ title: 'Privacy & terms agreement saved', tick: true });
    } catch (caught) {
      const detail = caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline');
      toast.show({ title: "Couldn't save agreement", detail });
    } finally {
      setSavingConsent(false);
    }
  };

  const toggleProductUpdates = async () => {
    if (savingConsent || !online || consent.isError) return;
    const next = !productUpdatesOn;
    setUpdatesDraft(next);
    setSavingConsent(true);
    try {
      const saved = await saveAccountConsent({ product_updates_agreed: next });
      queryClient.setQueryData(keys.accountConsent, saved);
      setUpdatesDraft(null);
      toast.show({ title: next ? 'Product updates turned on' : 'Product updates turned off', tick: true });
    } catch (caught) {
      setUpdatesDraft(null);
      const detail = caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline');
      toast.show({ title: "Couldn't update preference", detail });
    } finally {
      setSavingConsent(false);
    }
  };
  const people = family.data?.members.length ?? 0;
  const invites = (family.data?.pending_invites ?? []).filter((row) => row.state === 'pending').length;
  const shared = [
    `${people} ${people === 1 ? 'person' : 'people'}`,
    invites ? `${invites} invite${invites === 1 ? '' : 's'} waiting` : '',
  ]
    .filter(Boolean)
    .join(' and ');

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const data = await exportFamily();
      const text = JSON.stringify(data, null, 2);
      const filename = `little-lights-export-${new Date().toISOString().slice(0, 10)}.json`;
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await shareContent({ message: text, title: filename });
      }
      toast.show({ title: 'Your copy is ready', dock: 'screen' });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setDownloading(false);
    }
  };

  const removeChild = async () => {
    if (!activeChild || deletingChild) return;
    setDeletingChild(true);
    try {
      await deleteChild(activeChild.id);
      const next = await refreshChildren();
      const first = next.find((child) => child.id !== activeChild.id) ?? next[0];
      if (first) setActiveChildId(first.id);
      setConfirmChild(false);
      toast.show({ title: `${childName}'s things are deleted`, dock: 'screen' });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setDeletingChild(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Privacy and data" onBack={() => router.back()} />
      {!online ? <OfflineBanner onRetry={() => void family.refetch()} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 8 }}>
        {['Encrypted', 'Never sold', 'No ads'].map((label) => (
          <View
            key={label}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
            }}>
            <Image
              source={
                label === 'Encrypted'
                  ? require('../../../../assets/optimized/ico-encrypt.webp')
                  : label === 'Never sold'
                    ? require('../../../../assets/optimized/ico-notsold.webp')
                    : require('../../../../assets/optimized/ico-noads.webp')
              }
              style={{ width: 18, height: 18 }}
              contentFit="contain"
            />
            <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>{label}</Text>
          </View>
        ))}
      </View>
      <SectionLabel>Your copy</SectionLabel>
      <List>
        <InfoRow
          title="Download everything"
          detail="Notes, documents, passport, Journey"
          last
          leading={<Image source={require('../../../../assets/optimized/profile/v12-screens-ico-export.webp')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => void download()}
        />
      </List>
      {downloading ? (
        <Text variant="t2" style={{ marginTop: 8 }}>
          Preparing your copy
        </Text>
      ) : null}
      <SectionLabel>Who sees what</SectionLabel>
      <List>
        <InfoRow
          title="Shared with others"
          detail={shared || undefined}
          last
          leading={<Image source={require('../../../../assets/optimized/profile/v12-screens-ico-eye.webp')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/(tabs)/family' as Href)}
        />
      </List>
      <SectionLabel>What you agreed to</SectionLabel>
      <List>
        <InfoRow
          title="Privacy Policy"
          detail="Opens the Little Lights privacy and safety page"
          onPress={() => {
            void openUrl(PRIVACY_POLICY_URL).then((opened) => {
              if (!opened) toast.show({ title: 'Could not open the privacy page' });
            });
          }}
        />
        {consent.data?.has_agreed ? (
          <InfoRow
            title="Terms & Privacy Policy"
            detail={agreedDate ? `Policy v${policyVersion} · Agreed on ${agreedDate}` : `Policy v${policyVersion}`}
            value="Agreed"
          />
        ) : consent.isError ? (
          <InfoRow
            title="Terms & Privacy Policy"
            detail="Your saved consent record will appear once the server is updated."
            value="Pending"
          />
        ) : (
          <InfoRow
            title="Terms & Privacy Policy"
            detail={`Policy v${policyVersion} · Tap to record your agreement`}
            value={savingConsent ? 'Saving…' : 'Agree now'}
            onPress={online ? () => void recordAgreement() : undefined}
          />
        )}
        <ToggleRow
          title="Product updates & tips"
          detail="Occasional news about new Little Lights features"
          on={productUpdatesOn}
          onPress={() => void toggleProductUpdates()}
          disabled={savingConsent || !online || consent.isError}
          last
        />
      </List>
      <SectionLabel>App usage</SectionLabel>
      <List>
        <InfoRow
          title="Share how the app is used"
          detail="Little Lights does not collect usage analytics, so there is nothing to turn on or off."
          value="Off"
          last
        />
      </List>
      <SectionLabel>Delete</SectionLabel>
      <List>
        <InfoRow
          title={`Delete ${childName}'s things`}
          detail={`${words.cap} profile, notes, documents, Journey`}
          danger
          leading={<Image source={require('../../../../assets/optimized/ico-delete.webp')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={activeChild ? () => setConfirmChild(true) : undefined}
        />
        <InfoRow
          title="Delete my account"
          detail="Everything, for every child"
          danger
          last
          leading={<Image source={require('../../../../assets/optimized/ico-delete.webp')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => setDeletingAccount(true)}
        />
      </List>
      <BottomSheet visible={confirmChild} onClose={() => setConfirmChild(false)}>
        <Text variant="h3">{`Delete ${childName}'s things`}</Text>
        <Text variant="t2" style={{ marginTop: 6 }}>
          {`${words.cap} profile, notes, documents, Journey`}
        </Text>
        {children.length > 1 ? null : (
          <Text variant="t2" style={{ marginTop: 8 }}>
            This is the only child on the account.
          </Text>
        )}
        <View style={{ marginTop: 16, gap: 10 }}>
          <Button label={`Delete ${childName}'s things`} variant="red" loading={deletingChild} onPress={() => void removeChild()} />
          <Button label="Keep" variant="secondary" onPress={() => setConfirmChild(false)} />
        </View>
      </BottomSheet>
      <DeleteAccountSheet visible={deletingAccount} onClose={() => setDeletingAccount(false)} />
    </Screen>
  );
}
