import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { careArt, loveArtFor } from '@/features/care/lib/art';
import { calmShareLine, useCalmPlan } from '@/features/care/stores/calm-plan-store';
import { foodShareFoods, foodShareTip, useFood } from '@/features/care/stores/food-store';
import { CallPill, HeaderBack, WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  SHARE_SECTIONS,
  ageLine,
  allergiesLine,
  expiryPreview,
  readShareDraft,
  recipientName,
  selectedSections,
  talksTabLabel,
  useLighthouse,
  useLighthouseShares,
  type ShareSectionKey,
} from '@/features/care/stores/lighthouse-store';
import { medicinesSummaryLine, useMedicines } from '@/features/care/stores/medicines-store';
import { createAndShareLink } from '@/features/care/lib/share-actions';
import { useToast } from '@/components/ui/toast';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

export function SharePreviewScreen() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const layout = useLayout();
  const { activeChild, me } = useSession();
  const lighthouse = useLighthouse();
  const medicines = useMedicines();
  const food = useFood();
  const calmPlan = useCalmPlan();
  const record = lighthouse.data;
  const medicinesSummary = medicines.data ? medicinesSummaryLine(medicines.data) : record?.medicinesSummary;
  const sharedFoods = food.data ? foodShareFoods(food.data) : (record?.foodSummary.safeFoods ?? []);
  const sharedTip = food.data ? foodShareTip(food.data) : (record?.foodSummary.tip ?? '');
  const params = useLocalSearchParams<{ shareId?: string }>();
  const sharesQuery = useLighthouseShares();
  const saved = params.shareId ? sharesQuery.data?.find((row) => row.id === params.shareId) : undefined;
  const draft = saved
    ? {
        childId: saved.childId,
        recipient: saved.recipient,
        expiry: saved.expiry,
        sections: saved.sections,
      }
    : readShareDraft(activeChild?.id ?? 0);
  const sections = selectedSections(draft.sections);
  const scrollRef = useRef<{ scrollTo: (opts: { y: number; animated?: boolean }) => void } | null>(null);
  const offsets = useRef<Partial<Record<ShareSectionKey, number>>>({});
  const [jump, setJump] = useState<ShareSectionKey | null>(sections[0]?.key ?? null);
  const name = firstWord(activeChild?.name) || 'Child';
  const parentName = firstWord(me?.profile.name) || record?.updatedBy || 'Parent';
  const recipient = recipientName(draft.recipient);
  const hidden = [
    ...SHARE_SECTIONS.filter((row) => !draft.sections[row.key]).map((row) => row.hidden),
    'Notes & Documents',
  ].join(', ');
  const contacts = record?.emergencyContacts ?? [];
  const firstContact = contacts[0];
  const secondContact = contacts[1];

  const jumpTo = (key: ShareSectionKey) => {
    setJump(key);
    const y = offsets.current[key];
    if (typeof y === 'number') scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };

  const cards = sections.map((row) => row.key);

  if (!activeChild) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 12, paddingHorizontal: 20 }}>
        <Text>Choose a child to preview their Lighthouse.</Text>
      </View>
    );
  }

  if (!record || (params.shareId && sharesQuery.isLoading)) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 12, paddingHorizontal: 20 }}>
        <Text>Loading preview…</Text>
      </View>
    );
  }

  if (params.shareId && !saved) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 12, paddingHorizontal: 20 }}>
        <Text>This share link could not be found.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg }}>
      <View style={{ paddingTop: layout.insets.top + 7, paddingHorizontal: layout.pad }}>
        <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 72 }}>
            <HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/share-lighthouse' as Href))} />
          </View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }} numberOfLines={1}>
              Preview for {recipient}
            </Text>
            <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>Read-only · {expiryPreview(draft.expiry)}</Text>
          </View>
          <View style={{ width: 72 }} />
        </View>
      </View>

      <ScrollView
        ref={scrollRef as never}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: layout.pad, paddingBottom: 24 }}>
        <LinearGradient
          colors={['#FDF1E7', '#FCE7D8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ marginTop: 8, borderRadius: 22, borderWidth: 1, borderColor: parent.color.border, padding: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar uri={mediaUrl(activeChild?.avatar_url)} name={name} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('700'), fontSize: 19, lineHeight: 24, color: parent.color.ink }}>{name}&apos;s Lighthouse</Text>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                {[ageLine(activeChild), `Shared by ${parentName}`].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {firstContact ? (
              <View style={{ flex: 1 }}>
                <CallPill label={`Call ${firstContact.name} (${firstContact.role})`} phone={firstContact.phone} filled />
              </View>
            ) : null}
            {secondContact ? (
              <View style={{ flex: 1 }}>
                <CallPill label={`Call ${secondContact.name} (${secondContact.role})`} phone={secondContact.phone} />
              </View>
            ) : null}
          </View>
        </LinearGradient>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
          {sections.map((row) => {
            const on = jump === row.key;
            return (
              <Pressable
                key={row.key}
                onPress={() => jumpTo(row.key)}
                style={{
                  height: 34,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: on ? parent.color.primary : parent.color.surface,
                  borderWidth: 1,
                  borderColor: on ? parent.color.primary : parent.color.border,
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.onPrimary : parent.color.ink }}>{row.jump}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {cards.includes('medical') ? (
          <View
            onLayout={(event) => {
              offsets.current.medical = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14, backgroundColor: '#FDF1EE' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ ...geist('700'), flex: 1, fontSize: 15, color: parent.color.danger }}>
                    {allergiesLine(record.allergies) || 'Medical'}
                  </Text>
                  <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 999, backgroundColor: parent.color.surface, justifyContent: 'center' }}>
                    <Text style={{ ...geist('600'), fontSize: 11, color: parent.color.danger }}>Emergency</Text>
                  </View>
                </View>
              </View>
              {record.emergencySteps.map((step, index) => (
                <View key={step.id} style={{ padding: 14, flexDirection: 'row', gap: 10 }}>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: parent.color.danger,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.onPrimary }}>{index + 1}</Text>
                  </View>
                  <Text style={{ ...geist('500'), flex: 1, fontSize: 14, lineHeight: 20, color: parent.color.ink }}>{step.text}</Text>
                </View>
              ))}
              {record.gp.name ? (
                <View style={{ padding: 14, borderTopWidth: 1, borderTopColor: parent.color.border }}>
                  <Text style={{ ...geist('600'), color: parent.color.ink }}>{record.gp.name}</Text>
                  <Text variant="small">{record.gp.phone}</Text>
                </View>
              ) : null}
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('food') ? (
          <View
            onLayout={(event) => {
              offsets.current.food = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Image source={careArt.snack} style={{ width: 28, height: 28 }} contentFit="contain" />
                  <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Food & meals</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {sharedFoods.map((item) => (
                    <View
                      key={item}
                      style={{
                        height: 30,
                        paddingHorizontal: 10,
                        borderRadius: 999,
                        backgroundColor: parent.color.surface2,
                        justifyContent: 'center',
                      }}>
                      <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink }}>{item}</Text>
                    </View>
                  ))}
                </View>
                {sharedTip ? (
                  <Text variant="small" style={{ marginTop: 10, color: parent.color.ink2 }}>
                    {sharedTip}
                  </Text>
                ) : null}
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('talks') ? (
          <View
            onLayout={(event) => {
              offsets.current.talks = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                  <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{talksTabLabel(activeChild)}</Text>
                {record.phrases.slice(0, 2).map((phrase) => (
                  <Text key={phrase.id} variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                    {phrase.phrase} means {phrase.meaning.charAt(0).toLowerCase() + phrase.meaning.slice(1)}
                  </Text>
                ))}
                <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                  {record.talkGuidance}
                </Text>
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('calm') ? (
          <View
            onLayout={(event) => {
              offsets.current.calm = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Image source={careArt.lifebuoy} style={{ width: 28, height: 28 }} contentFit="contain" />
                  <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Calm plan</Text>
                </View>
                <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                  {calmPlan.data ? calmShareLine(calmPlan.data) : record.calmSummary}
                </Text>
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('about') ? (
          <View
            onLayout={(event) => {
              offsets.current.about = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>About {name}</Text>
                <Text variant="small" style={{ marginTop: 6, color: parent.color.ink2 }}>
                  {record.bio}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {record.thingsLoved.map((item) => (
                    <View
                      key={item.id}
                      style={{
                        height: 32,
                        paddingHorizontal: 10,
                        borderRadius: 999,
                        backgroundColor: parent.color.surface2,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}>
                      <Image source={loveArtFor(item.label)} style={{ width: 18, height: 18 }} contentFit="contain" />
                      <Text style={{ ...geist('500'), fontSize: 13 }}>{item.label}</Text>
                    </View>
                  ))}
                </View>
                {record.sensoryAndComfort.map((row) => (
                  <Text key={row.id} variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                    {row.title}: {row.detail}
                  </Text>
                ))}
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('daily') ? (
          <View
            onLayout={(event) => {
              offsets.current.daily = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Daily care</Text>
                {record.dailyCareAndAids.map((row) => (
                  <Text key={row.id} variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                    {row.title}: {row.detail}
                  </Text>
                ))}
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('medicines') ? (
          <View
            onLayout={(event) => {
              offsets.current.medicines = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard>
              <View style={{ padding: 14 }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Medicines</Text>
                <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                  {medicinesSummary}
                </Text>
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('allergies') ? (
          <View
            onLayout={(event) => {
              offsets.current.allergies = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard tint="#FDF1EE">
              <View style={{ padding: 14 }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Allergies</Text>
                {(record?.allergies ?? []).map((row) => (
                  <Text key={row.id} variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                    {row.name}
                    {row.severity ? ` · ${row.severity}` : ''}
                    {row.note ? ` · ${row.note}` : ''}
                  </Text>
                ))}
              </View>
            </WhiteCard>
          </View>
        ) : null}

        {cards.includes('seizure') ? (
          <View
            onLayout={(event) => {
              offsets.current.seizure = event.nativeEvent.layout.y;
            }}
            style={{ marginBottom: 12 }}>
            <WhiteCard tint="#FDF1EE">
              <View style={{ padding: 14 }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Seizure plan</Text>
                <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
                  Stay calm, time the seizure, and follow the saved response steps.
                </Text>
              </View>
            </WhiteCard>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={{
          backgroundColor: parent.color.surface,
          borderTopWidth: 1,
          borderTopColor: parent.color.border,
          paddingHorizontal: layout.pad,
          paddingTop: 12,
          paddingBottom: Math.max(layout.insets.bottom, 12) + 8,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Icon name="lock-outline" size={14} color={parent.color.ink3} />
          <Text variant="small" style={{ flex: 1, color: parent.color.ink2 }}>
            Hidden from {recipient}: {hidden}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Back' : 'Edit selection'}
            onPress={() => router.back()}
            style={({ pressed }) => ({
              flex: 1,
              height: 48,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.85 : 1,
            })}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{saved ? 'Back' : 'Edit selection'}</Text>
          </Pressable>
          {saved ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share link"
            onPress={() => {
              void createAndShareLink(draft, record, parentName).then(({ shares, created }) => {
                if (activeChild) client.setQueryData(keys.lighthouseShares(activeChild.id), shares);
                toast.show({ title: 'Share link ready', tick: true });
                router.push(`/(tabs)/care/share-qr?shareId=${created.id}` as Href);
              });
            }}
            style={({ pressed }) => ({
              flex: 1,
              height: 48,
              borderRadius: 999,
              backgroundColor: parent.color.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.85 : 1,
            })}>
            <Icon name="share" size={16} color={parent.color.onPrimary} />
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.onPrimary }}>Share link</Text>
          </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
