import { Pressable, ScrollView, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { IconButton } from '@/components/ui/top-bar';
import { addArt } from '@/features/add/lib/art';
import { DockedSheet } from '@/features/add/components/sheet';
import { useCareAccess } from '@/features/care/lib/carer-access';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

type AddChoice = {
  key: 'note' | 'win' | 'routine' | 'appointment' | 'daily-obs' | 'weekly-obs';
  title: string;
  detail: string;
  art: ImageSource;
  fill: string;
  href?: string;
};

const baseChoices: AddChoice[] = [
  {
    key: 'note',
    title: 'Note',
    detail: 'Something you noticed',
    art: addArt.note,
    fill: parent.tile.butter,
    href: '/add/note',
  },
  {
    key: 'win',
    title: 'Little win',
    detail: 'Something that went well',
    art: addArt.sticker,
    fill: parent.tile.butter,
    href: '/add/win',
  },
  {
    key: 'routine',
    title: 'Routine or reminder',
    detail: 'Picture steps, or a simple reminder',
    art: addArt.steps,
    fill: parent.tile.peach,
    href: '/add/routine',
  },
  {
    key: 'appointment',
    title: 'Appointment',
    detail: 'A visit on a date, with who and where',
    art: addArt.doctor,
    fill: parent.tile.sky,
    href: '/add/appointment',
  },
];

const observationChoices: AddChoice[] = [
  {
    key: 'daily-obs',
    title: 'Daily observation',
    detail: 'Log mood, sleep, meals, and how today went',
    art: addArt.observation,
    fill: parent.tile.sage,
    href: '/(tabs)/today/observations/new?kind=daily',
  },
  {
    key: 'weekly-obs',
    title: 'Weekly observation',
    detail: "Log this week's progress",
    art: addArt.weekly,
    fill: parent.tile.lilac,
    href: '/(tabs)/today/observations/new?kind=weekly',
  },
];

export function AddMenu() {
  const router = useRouter();
  const layout = useLayout();
  const { activeChild } = useSession();
  const access = useCareAccess();
  const childName = activeChild?.name?.trim() ?? '';
  const listMaxHeight = Math.max(240, layout.height * 0.86 - 150);
  const choices = [...baseChoices, ...observationChoices].filter((choice) => {
    if (choice.key === 'note') return access.canViewNotes;
    if (choice.key === 'win') return access.canViewWins;
    if (choice.key === 'routine' || choice.key === 'appointment') return access.canEditMedical;
    if (choice.key === 'daily-obs' || choice.key === 'weekly-obs') return access.canEditMedical && access.canViewNotes;
    return true;
  });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));

  return (
    <DockedSheet onClose={close}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={{
            flex: 1,
            ...geist('600'),
            fontSize: 23,
            lineHeight: 28,
            letterSpacing: -0.7,
            color: parent.color.ink,
          }}>
          {childName ? `Add for ${childName}` : 'Add'}
        </Text>
        <IconButton name="close-x-thin" label="Close" onPress={close} size={36} iconSize={15} />
      </View>
      <ScrollView
        style={{ marginTop: 14, maxHeight: listMaxHeight }}
        contentContainerStyle={{ paddingBottom: 4 }}
        showsVerticalScrollIndicator={false}>
        <View
          style={{
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 22,
            overflow: 'hidden',
            ...shadow('e1'),
          }}>
          {choices.length === 0 ? (
            <View style={{ paddingVertical: 24, paddingHorizontal: 18, alignItems: 'center', gap: 6 }}>
              <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink, textAlign: 'center' }}>
                Nothing to add right now
              </Text>
              <Text variant="t2" style={{ textAlign: 'center' }}>
                Ask the family owner if you need access to add notes or wins.
              </Text>
            </View>
          ) : choices.map((choice, index) => (
            <Pressable
              key={choice.title}
              accessibilityRole="button"
              accessibilityLabel={`${choice.title}. ${choice.detail}`}
              onPress={choice.href ? () => router.replace(choice.href as Href) : undefined}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 13,
                minHeight: 66,
                paddingVertical: 9,
                paddingHorizontal: 14,
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: parent.color.border,
                backgroundColor: pressed ? parent.color.surface2 : 'transparent',
              })}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: choice.fill,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Image source={choice.art} style={{ width: 43, height: 43 }} contentFit="contain" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
                  {choice.title}
                </Text>
                <Text variant="t2">{choice.detail}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={{ height: 6 }} />
    </DockedSheet>
  );
}
