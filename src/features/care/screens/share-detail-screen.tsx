import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  SHARE_SECTIONS,
  selectedCount,
  shareSectionTitle,
  shareStatusLine,
  sharedSectionsLine,
  useLighthouseShares,
  type ShareExpiry,
  type ShareRecord,
  type ShareSectionKey,
} from '@/features/care/stores/lighthouse-store';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useUpdateShare } from '@/features/care/stores/sharing-store';
import { Toggle } from '@/features/together/components/together-toggle';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const EXPIRY: { key: ShareExpiry; label: string }[] = [
  { key: '24h', label: '24 hours' },
  { key: '7d', label: '7 days' },
  { key: 'until-revoked', label: 'Until revoked' },
];

export function ShareDetailScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const { activeChild, ready } = useSession();
  const sharesQuery = useLighthouseShares();
  const update = useUpdateShare();
  const name = firstWord(activeChild?.name) || 'Child';
  const share = sharesQuery.data?.find((row) => row.id === params.id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/safety' as Href));

  if (sharesQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Shared link" childName={name} child={activeChild} onBack={goBack} />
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
        <CarePageHeader title="Shared link" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading share link…</Text>
      </Screen>
    );
  }

  if (!share) {
    return (
      <Screen>
        <CarePageHeader title="Shared link" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">This share link could not be found.</Text>
      </Screen>
    );
  }

  return (
    <ShareDetailBody
      key={`${share.id}-${share.recipient}-${share.expiry}-${JSON.stringify(share.sections)}`}
      share={share}
      childName={name}
      child={activeChild}
      onBack={goBack}
      onPreview={() => router.push(`/(tabs)/care/share-preview?shareId=${share.id}` as Href)}
      onShowQr={() => router.push(`/(tabs)/care/share-qr?shareId=${share.id}` as Href)}
      onSave={async (next) => {
        try {
          await update.mutateAsync({
            id: share.id,
            recipient: next.recipient,
            expiry: next.expiry,
            sections: next.sections,
          });
          toast.show({ title: 'Share link updated.' });
        } catch (caught) {
          toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
          throw caught;
        }
      }}
    />
  );
}

function ShareDetailBody({
  share,
  childName,
  child,
  onBack,
  onPreview,
  onShowQr,
  onSave,
}: {
  share: ShareRecord;
  childName: string;
  child: ReturnType<typeof useSession>['activeChild'];
  onBack: () => void;
  onPreview: () => void;
  onShowQr: () => void;
  onSave: (next: { recipient: string; expiry: ShareExpiry; sections: Record<ShareSectionKey, boolean> }) => Promise<void>;
}) {
  const canEdit = !share.revoked;
  const [recipient, setRecipient] = useState(share.recipient);
  const [expiry, setExpiry] = useState<ShareExpiry>(share.expiry);
  const [sections, setSections] = useState(share.sections);
  const [saving, setSaving] = useState(false);
  const count = selectedCount(sections);
  const dirty =
    recipient.trim() !== share.recipient ||
    expiry !== share.expiry ||
    SHARE_SECTIONS.some((row) => sections[row.key] !== share.sections[row.key]);

  const save = async () => {
    if (!canEdit || !dirty || count < 1 || !recipient.trim()) return;
    setSaving(true);
    try {
      await onSave({ recipient: recipient.trim(), expiry, sections });
    } catch {
      // Stay on the form. The toast already explained the failed save.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <CarePageHeader title="Shared link" childName={childName} child={child} onBack={onBack} />

      <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.4, color: parent.color.ink, marginTop: 8 }}>
        {share.recipient}
      </Text>
      <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
        {shareStatusLine(share)}
      </Text>
      <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
        {sharedSectionsLine(share.sections, child)}
      </Text>

      {canEdit ? (
        <View style={{ marginTop: 16 }}>
        <WhiteCard>
          <View style={{ padding: 14 }}>
            <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3, marginBottom: 8 }}>
              WHO IS THIS LINK FOR?
            </Text>
            <TextField
              value={recipient}
              onChangeText={setRecipient}
              placeholder="Babysitter — Chloe"
              accessibilityLabel="Who is this link for"
            />
            <Text style={{ ...geist('600'), marginTop: 16, marginBottom: 8, fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>
              LINK EXPIRES
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {EXPIRY.map((item) => {
                const on = expiry === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setExpiry(item.key)}
                    style={{
                      flex: 1,
                      height: 36,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? parent.color.primary : parent.color.surface,
                      borderWidth: 1,
                      borderColor: on ? parent.color.primary : parent.color.border,
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 12, color: on ? parent.color.onPrimary : parent.color.ink }}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </WhiteCard>
        </View>
      ) : null}

      <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>WHAT THIS LINK SHARES</Text>
        <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.success }}>{`${count} of ${SHARE_SECTIONS.length} selected`}</Text>
      </View>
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
                {shareSectionTitle(row.key, child, row.title)}
              </Text>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                {sections[row.key] ? 'Included in this link' : 'Not shared'}
              </Text>
            </View>
            {canEdit ? (
              <Toggle
                label={row.title}
                value={sections[row.key]}
                onChange={(value) => setSections((current) => ({ ...current, [row.key]: value }))}
              />
            ) : (
              <Text style={{ ...geist('600'), fontSize: 13, color: sections[row.key] ? parent.color.success : parent.color.ink3 }}>
                {sections[row.key] ? 'Shared' : 'Off'}
              </Text>
            )}
          </View>
        ))}
      </WhiteCard>

      <View style={{ marginTop: 16, gap: 8 }}>
        <Button label="Show QR code" variant="secondary" onPress={onShowQr} disabled={Boolean(share.revoked)} />
        <Button label="Preview what they see" variant="secondary" onPress={onPreview} disabled={count < 1} />
        {canEdit ? (
          <Button
            label={saving ? 'Saving…' : 'Save changes'}
            onPress={() => void save()}
            disabled={!dirty || count < 1 || !recipient.trim() || saving}
          />
        ) : (
          <Text variant="small" style={{ color: parent.color.ink3 }}>
            This link is revoked, so what was shared can be viewed but not changed.
          </Text>
        )}
      </View>
    </Screen>
  );
}
