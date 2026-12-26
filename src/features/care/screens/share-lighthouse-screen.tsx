import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { HeaderPill, LighthouseHeader, WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  SHARE_SECTIONS,
  aboutTabLabel,
  foodAllergyName,
  readShareDraft,
  selectedCount,
  talksTabLabel,
  useLighthouse,
  writeShareDraft,
  type ShareDraft,
  type ShareExpiry,
  type ShareSectionKey,
} from '@/features/care/stores/lighthouse-store';
import { medicinesSummaryLine, useMedicines } from '@/features/care/stores/medicines-store';
import { createAndShareLink } from '@/features/care/lib/share-actions';
import { Toggle } from '@/features/together/components/together-toggle';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const EXPIRY: { key: ShareExpiry; label: string }[] = [
  { key: '24h', label: '24 hours' },
  { key: '7d', label: '7 days' },
  { key: 'until-revoked', label: 'Until revoked' },
];

export function ShareLighthouseScreen() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const { activeChild, me } = useSession();
  const lighthouse = useLighthouse();
  const medicines = useMedicines();
  const medicinesDetail = medicines.data ? medicinesSummaryLine(medicines.data) : 'Medicine schedule';
  const childId = activeChild?.id ?? 0;
  const params = useLocalSearchParams<{ seizure?: string }>();
  const [draft, setDraft] = useState<ShareDraft>(() => {
    const current = readShareDraft(childId);
    if (params.seizure === '1') {
      return { ...current, sections: { ...current.sections, seizure: true } };
    }
    return current;
  });
  useEffect(() => {
    if (params.seizure === '1') writeShareDraft(draft);
  }, [draft, params.seizure]);
  const count = selectedCount(draft.sections);
  const canShare = count > 0;
  const peanut = foodAllergyName(lighthouse.data);

  const update = (next: ShareDraft) => {
    setDraft(next);
    writeShareDraft(next);
  };

  if (lighthouse.isError) {
    return (
      <Screen>
        <LighthouseHeader
          title="Share Lighthouse"
          child={activeChild}
          left={<HeaderPill label="Cancel" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <ErrorState
          title="Lighthouse didn't load"
          body="Lighthouse could not be loaded from the server. A share link cannot be created until that request succeeds."
          onRetry={() => void lighthouse.refetch()}
        />
      </Screen>
    );
  }

  const sectionTitle = (key: ShareSectionKey, fallback: string) => {
    if (key === 'about') return `${aboutTabLabel(activeChild)} & sensory`;
    if (key === 'talks') return talksTabLabel(activeChild);
    return fallback;
  };

  return (
    <Screen
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Preview"
            disabled={!canShare}
            onPress={() => router.push('/(tabs)/care/share-preview' as Href)}
            style={({ pressed }) => ({
              flex: 1,
              height: 48,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: !canShare ? 0.4 : pressed ? 0.85 : 1,
            })}>
            <Icon name="eye-preview" size={18} color={parent.color.ink} />
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Preview</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create share link"
            disabled={!canShare}
            onPress={() => {
              if (!lighthouse.data || !canShare) {
                toast.show({ title: "Lighthouse didn't load. A share link cannot be created yet." });
                return;
              }
              void createAndShareLink(draft, lighthouse.data, firstWord(me?.profile.name) || 'Parent')
                .then(({ shares, created }) => {
                  client.setQueryData(keys.lighthouseShares(childId), shares);
                  toast.show({ title: 'Share link ready', detail: 'View only. You can stop it any time.', tick: true });
                  router.push(`/(tabs)/care/share-qr?shareId=${created.id}` as Href);
                })
                .catch((caught) => {
                  toast.show({
                    title: caught instanceof ApiError ? caught.message : messageFor('internal_error'),
                  });
                });
            }}
            style={({ pressed }) => ({
              flex: 1.2,
              height: 48,
              borderRadius: 999,
              backgroundColor: parent.color.primary,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !canShare ? 0.4 : pressed ? 0.85 : 1,
            })}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.onPrimary }}>Create share link</Text>
          </Pressable>
        </View>
      }>
      <LighthouseHeader
        title="Share Lighthouse"
        child={activeChild}
        left={<HeaderPill label="Cancel" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
      />

      <WhiteCard>
        <View style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>WHO IS THIS LINK FOR?</Text>
            <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 999, backgroundColor: parent.color.surface2, justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 11, color: parent.color.ink2 }}>View only</Text>
            </View>
          </View>
          <TextField
            value={draft.recipient}
            onChangeText={(recipient) => update({ ...draft, recipient })}
            placeholder="Babysitter — Chloe"
            accessibilityLabel="Who is this link for"
          />
          <Text style={{ ...geist('600'), marginTop: 16, marginBottom: 8, fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>
            LINK EXPIRES
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {EXPIRY.map((item) => {
              const on = draft.expiry === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => update({ ...draft, expiry: item.key })}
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
                  <Text style={{ ...geist('600'), fontSize: 12, color: on ? parent.color.onPrimary : parent.color.ink }}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </WhiteCard>

      <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>CHOOSE WHAT TO SHARE</Text>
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{sectionTitle(row.key, row.title)}</Text>
                {row.key === 'medical' && peanut ? (
                  <View style={{ paddingHorizontal: 8, height: 20, borderRadius: 999, backgroundColor: parent.pill.red.bg, justifyContent: 'center' }}>
                    <Text style={{ ...geist('600'), fontSize: 11, color: parent.pill.red.fg }}>{peanut}</Text>
                  </View>
                ) : null}
              </View>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                {row.key === 'medicines' ? medicinesDetail : row.detail}
              </Text>
            </View>
            <Toggle
              label={row.title}
              value={draft.sections[row.key]}
              onChange={(value) => update({ ...draft, sections: { ...draft.sections, [row.key]: value } })}
            />
          </View>
        ))}
      </WhiteCard>

      <Text variant="small" style={{ marginTop: 12, color: parent.color.ink3 }}>
        Private Notes, Documents & Journey are never included in share links.
      </Text>
    </Screen>
  );
}
