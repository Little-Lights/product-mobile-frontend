import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { isPermissionDenied } from '@/api/errors';
import { AccessOffState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { NotificationBell } from '@/features/notifications/components/bell';
import { careArt } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { useCalmPlan } from '@/features/care/stores/calm-plan-store';
import { useDocuments } from '@/features/care/stores/documents-store';
import { useFood } from '@/features/care/stores/food-store';
import { useJourney } from '@/features/care/stores/journey-store';
import { useLighthouse } from '@/features/care/stores/lighthouse-store';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useMedicines } from '@/features/care/stores/medicines-store';
import { useCareNotes } from '@/features/care/stores/notes-store';
import { SectionHead } from '@/features/care/components/page-header';
import { useCareOnline, useSafetySummary } from '@/features/care/stores/sharing-store';
import { useCareSummary, type CareBadgeTone, type CareTile } from '@/features/care/hooks/use-care-summary';
import { SwitchChildSheet } from '@/features/child/components/switch-sheet';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const badgeTone: Record<CareBadgeTone, { bg: string; fg: string }> = {
  ok: { bg: parent.pill.ok.bg, fg: parent.pill.ok.fg },
  stone: { bg: parent.pill.grey.bg, fg: parent.pill.grey.fg },
  allergy: { bg: parent.pill.red.bg, fg: parent.pill.red.fg },
};

function Badge({ label, tone }: { label: string; tone: CareBadgeTone }) {
  const colors = badgeTone[tone];
  return (
    <View
      style={{
        height: 22,
        paddingHorizontal: 8,
        borderRadius: 999,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ ...geist('600'), fontSize: 11, lineHeight: 14, color: colors.fg }}>{label}</Text>
    </View>
  );
}

function Tile({ tile, offline }: { tile: CareTile; offline?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tile.title}
      onPress={() => router.push(tile.href)}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 148,
        borderRadius: 20,
        backgroundColor: tile.tint,
        padding: 12,
        opacity: pressed ? 0.88 : 1,
      })}>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Image source={tile.art} style={{ width: 52, height: 52 }} contentFit="contain" />
        {offline ? (
          <Badge label="Available offline" tone="ok" />
        ) : tile.badge ? (
          <Badge label={tile.badge.label} tone={tile.badge.tone} />
        ) : (
          <View style={{ width: 1, height: 22 }} />
        )}
      </View>
      <View style={{ marginTop: 'auto', width: '100%' }}>
        <Text style={{ ...geist('700'), fontSize: 16, lineHeight: 20, letterSpacing: -0.3, color: parent.color.ink }}>
          {tile.title}
        </Text>
        <Text numberOfLines={1} style={{ ...geist('400'), marginTop: 3, fontSize: 12, lineHeight: 16, color: parent.color.ink2 }}>
          {tile.subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export function CareHome() {
  const router = useRouter();
  const summary = useCareSummary();
  const safety = useSafetySummary();
  const documents = useDocuments();
  const lighthouse = useLighthouse();
  const medicines = useMedicines();
  const notes = useCareNotes();
  const journey = useJourney();
  const food = useFood();
  const calm = useCalmPlan();
  const online = useCareOnline();
  const access = useCareAccess();
  const { activeChild, children, setActiveChildId, ready } = useSession();
  const [switching, setSwitching] = useState(false);
  const firstName = firstWord(activeChild?.name) || 'Child';
  const carer = isCarer(access);
  const realError = (failed: boolean, err: unknown) => failed && !isPermissionDenied(err);
  const careFailed =
    (access.canViewPassport &&
      (realError(lighthouse.isError, lighthouse.error) ||
        realError(medicines.isError, medicines.error) ||
        realError(food.isError, food.error) ||
        realError(calm.isError, calm.error))) ||
    (access.canViewDocuments && realError(documents.isError, documents.error)) ||
    (access.canViewNotes && realError(notes.isError, notes.error)) ||
    (access.canViewWins && realError(journey.isError, journey.error)) ||
    (access.canEditMedical && safety.failed);
  const tiles = summary.tiles.filter((tile) => {
    if (tile.key === 'medicines' || tile.key === 'calm-plan' || tile.key === 'food') return access.canViewPassport;
    if (tile.key === 'documents') return access.canViewDocuments;
    if (tile.key === 'notes' || tile.key === 'observations') return access.canViewNotes;
    if (tile.key === 'journey') return access.canViewWins;
    return true;
  });
  const rows = Array.from({ length: Math.ceil(tiles.length / 2) }, (_, index) => tiles.slice(index * 2, index * 2 + 2));
  const offlineTiles = new Set(['medicines', 'calm-plan', 'food', 'notes', 'journey', 'observations']);
  const docs = documents.data?.documents ?? [];
  const savedOffline = docs.filter((doc) => doc.offline).length;
  const loading =
    !ready ||
    (Boolean(activeChild) &&
      ((access.canViewDocuments && documents.isLoading) || (access.canEditMedical && safety.loading)));

  return (
    <Screen tabs>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          accessibilityRole="header"
          style={{ ...geist('700'), fontSize: 29, lineHeight: 34, letterSpacing: -0.8, color: parent.color.ink }}>
          My Care
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={firstName}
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
            <Avatar name={firstName} size={24} />
            <Text style={{ ...geist('600'), fontSize: 14, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
              {firstName}
            </Text>
            <Icon name="chevron-down" size={13} color={parent.color.ink3} />
          </Pressable>
          <IconButton name="search" label="Search" size={40} iconSize={20} onPress={() => router.push('/(tabs)/care/search' as Href)} />
          <NotificationBell size={40} iconSize={20} />
        </View>
      </View>

      {loading ? (
        <View style={{ marginTop: 16 }}>
          <SkeletonRows rows={5} />
        </View>
      ) : null}

      {!loading && careFailed ? (
        <View
          style={{
            marginTop: 10,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>Care records didn't load</Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
            These sections could not be loaded from the server. Nothing here is saved until those requests succeed.
          </Text>
        </View>
      ) : null}

      {!loading && !online ? (
        <View
          style={{
            marginTop: 10,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.goldSoft,
            borderWidth: 1,
            borderColor: parent.color.gold,
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.goldInk }}>Offline · Saved on this phone</Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.goldInk }}>
            Emergency info, medicines, and notes work offline. Changes sync when you reconnect.
          </Text>
        </View>
      ) : null}

      {loading ? null : !access.canViewPassport && tiles.length === 0 && !access.canEditMedical ? (
        <AccessOffState
          title="My Care is turned off"
          body="Ask the family owner if you need access to Care sections."
        />
      ) : (
        <>
      {access.canViewPassport ? (
      <LinearGradient
        colors={['#FDF1E7', '#FCE7D8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          marginTop: 10,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: parent.color.border,
          padding: 16,
          flexDirection: 'row',
          gap: 12,
        }}>
        <Image source={careArt.passport} style={{ width: 72, height: 88 }} contentFit="contain" />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ ...geist('700'), flex: 1, fontSize: 20, lineHeight: 25, letterSpacing: -0.4, color: parent.color.ink }}>
              {summary.lighthouseTitle}
            </Text>
            {!online ? <Badge label="Available offline" tone="ok" /> : null}
          </View>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
            {summary.lighthouseSubtitle}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open"
              onPress={() => router.push('/(tabs)/care/lighthouse' as Href)}
              style={({ pressed }) => ({
                height: 36,
                paddingHorizontal: 18,
                borderRadius: 999,
                backgroundColor: parent.color.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.onPrimary }}>Open</Text>
            </Pressable>
            {carer ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share"
              onPress={() => router.push('/(tabs)/care/share-lighthouse' as Href)}
              style={({ pressed }) => ({
                height: 36,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                opacity: pressed ? 0.85 : 1,
              })}>
              <Icon name="share" size={15} color={parent.color.ink} />
              <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>Share</Text>
            </Pressable>
            )}
          </View>
        </View>
      </LinearGradient>
      ) : null}

      <View style={{ marginTop: 12, gap: 12 }}>
        {rows.map((row) => (
          <View key={row.map((tile) => tile.key).join('-')} style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
            {row.map((tile) => (
              <Tile key={tile.key} tile={tile} offline={!online && offlineTiles.has(tile.key)} />
            ))}
            {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
      </View>

      {!online && access.canViewDocuments ? (
        <View>
          <SectionHead left="DOCUMENTS" right={`${savedOffline} of ${docs.length} saved offline`} />
          <WhiteCard>
            {docs.length ? (
              docs.map((doc, index) => (
                <Pressable
                  key={doc.id}
                  accessibilityRole="button"
                  accessibilityLabel={doc.title}
                  onPress={() => router.push(`/(tabs)/care/documents/${doc.id}` as Href)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderBottomWidth: index === docs.length - 1 ? 0 : 1,
                    borderBottomColor: parent.color.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                  }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{doc.title}</Text>
                    <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                      {doc.category}
                    </Text>
                  </View>
                  {doc.offline ? (
                    <Badge label="Available offline" tone="ok" />
                  ) : (
                    <View
                      style={{
                        height: 22,
                        paddingHorizontal: 8,
                        borderRadius: 999,
                        backgroundColor: parent.color.goldSoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 11, color: parent.color.goldInk }}>Needs internet</Text>
                    </View>
                  )}
                </Pressable>
              ))
            ) : (
              <View style={{ padding: 14 }}>
                <Text variant="small" style={{ color: parent.color.ink2 }}>
                  No documents saved for {firstName}.
                </Text>
              </View>
            )}
          </WhiteCard>
        </View>
      ) : null}

      {access.canEditMedical ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Safety & sharing"
        onPress={() => router.push('/(tabs)/care/safety' as Href)}
        style={({ pressed }) => ({
          marginTop: 12,
          minHeight: 72,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          paddingHorizontal: 14,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          opacity: pressed ? 0.88 : 1,
        })}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            backgroundColor: parent.color.successSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Image source={careArt.shield} style={{ width: 28, height: 28 }} contentFit="contain" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('700'), fontSize: 16, lineHeight: 20, letterSpacing: -0.3, color: parent.color.ink }}>
            Safety & sharing
          </Text>
          <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
            {safety.subtitle}
          </Text>
        </View>
        <Icon name="chevron-right" size={16} color={parent.color.ink3} />
      </Pressable>
      ) : null}
        </>
      )}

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
          router.push({ pathname: '/settings/add-child', params: { from: 'care' } });
        }}
      />
    </Screen>
  );
}
