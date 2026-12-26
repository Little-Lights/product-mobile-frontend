import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { patchChildDetails, type ChildDetailsPatch } from '@/api/endpoints/children';
import { ApiError, messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { EmptyState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import {
  type ChildWords,
} from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

export const loveArt = {
  'l-dino': require('../../../../assets/images/onboarding/l-dino.png'),
  'l-train': require('../../../../assets/images/onboarding/l-train.png'),
  'l-cars': require('../../../../assets/images/onboarding/l-cars.png'),
  'l-space': require('../../../../assets/images/onboarding/l-space.png'),
  'l-animals': require('../../../../assets/images/onboarding/l-animals.png'),
  'l-music': require('../../../../assets/images/onboarding/l-music.png'),
  'l-water': require('../../../../assets/images/onboarding/l-water.png'),
  'l-bubbles': require('../../../../assets/images/onboarding/l-bubbles.png'),
  'l-puzzles': require('../../../../assets/images/onboarding/l-puzzles.png'),
  'l-blocks': require('../../../../assets/images/onboarding/l-blocks.png'),
  'l-drawing': require('../../../../assets/images/onboarding/l-drawing.png'),
  'l-stories': require('../../../../assets/images/onboarding/l-stories.png'),
  'l-dancing': require('../../../../assets/images/onboarding/l-dancing.png'),
  'l-outdoors': require('../../../../assets/images/onboarding/l-outdoors.png'),
  'l-swings': require('../../../../assets/images/onboarding/l-swings.png'),
  'l-cooking': require('../../../../assets/images/onboarding/l-cooking.png'),
  'l-sensory': require('../../../../assets/images/onboarding/l-sensory.png'),
  'l-videos': require('../../../../assets/images/onboarding/l-videos.png'),
} as const;

export const talkArt = {
  'm-sentences': require('../../../../assets/images/onboarding/m-sentences.png'),
  'm-words': require('../../../../assets/images/onboarding/m-words.png'),
  'm-signs': require('../../../../assets/images/onboarding/m-signs.png'),
  'm-pictures': require('../../../../assets/images/onboarding/m-pictures.png'),
  'm-aac': require('../../../../assets/images/onboarding/m-aac.png'),
  'm-else': require('../../../../assets/images/onboarding/m-else.png'),
} as const;

export const clockArt = require('../../../../assets/images/onboarding/ico-clock.png');
export const sproutArt = require('../../../../assets/images/onboarding/ico-sprout.png');

export const TILES = [parent.tile.butter, parent.tile.peach, parent.tile.sky, parent.tile.sage, parent.tile.lilac];

export const lovesHref = '/(setup)/loves' as Href;
export const talkHref = '/(setup)/talk' as Href;
export const practiceHref = '/(setup)/practice' as Href;
export const readyHref = '/(setup)/ready' as Href;
export const todayHref = '/(tabs)/today' as Href;
export const familyHref = '/(tabs)/family' as Href;
export const aboutHref = '/(setup)/about' as Href;

export function leave(router: ReturnType<typeof useRouter>, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function childLabel(child: ChildRead) {
  return firstWord(child.name) || 'your child';
}

export async function persistDetails(
  client: ReturnType<typeof useQueryClient>,
  session: ReturnType<typeof useSession>,
  childId: number,
  body: ChildDetailsPatch,
) {
  const saved = await patchChildDetails(childId, body);
  if (
    (body.story !== undefined && saved.story === undefined) ||
    (body.loves !== undefined && saved.loves === undefined) ||
    (body.communication !== undefined && saved.communication === undefined)
  ) {
    throw new ApiError({
      status: 502,
      code: 'bad_response',
      message: 'The server accepted the change but did not return the saved profile fields.',
    });
  }
  client.setQueryData(keys.child(saved.id), saved);
  await session.refreshChildren().catch(() => undefined);
  void client.invalidateQueries({ queryKey: keys.lighthouse(saved.id) });
}

export function SetupScreen({
  onBack,
  onSkip,
  footer,
  keyboard,
  children,
}: {
  onBack: () => void;
  onSkip?: () => void;
  footer?: ReactNode;
  keyboard?: boolean;
  children: ReactNode;
}) {
  return (
    <Screen column="onboarding" keyboard={keyboard} footer={footer}>
      <TopBar
        onBack={onBack}
        right={
          onSkip ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip"
              onPress={onSkip}
              hitSlop={8}
              style={{ minWidth: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontFamily.geist500, fontSize: 15, lineHeight: 20, color: parent.color.ink2 }}>
                Skip
              </Text>
            </Pressable>
          ) : undefined
        }
      />
      {children}
    </Screen>
  );
}

export function LoadingSetup({ onBack }: { onBack: () => void }) {
  return (
    <Screen column="onboarding">
      <TopBar onBack={onBack} />
      <SkeletonRows rows={4} />
    </Screen>
  );
}

export function NeedChild() {
  const router = useRouter();
  return (
    <Screen column="onboarding" footer={<Button label="About your child" onPress={() => router.replace(aboutHref)} />}>
      <TopBar onBack={() => leave(router, aboutHref)} />
      <EmptyState
        title="Add your child first"
        body="Their name is saved with your family. Then you can tell us their story."
      />
    </Screen>
  );
}

export function SaveError({ body }: { body: string }) {
  return (
    <View style={{ marginTop: 12, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: parent.color.dangerSoft }}>
      <Text style={{ fontSize: 13.5, lineHeight: 19, color: parent.color.dangerInk }}>{body}</Text>
    </View>
  );
}

export function PickChip({
  label,
  selected,
  onPress,
  onLongPress,
  height = 38,
  fontSize = 14.5,
  tick = true,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  height?: number;
  fontSize?: number;
  tick?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        height,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? parent.color.ink : parent.color.border2,
        backgroundColor: selected ? parent.color.ink : parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 15,
        opacity: pressed ? 0.88 : 1,
      })}>
      {selected && tick ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
      <Text variant="chip" style={{ fontSize, color: selected ? '#FFFFFF' : parent.color.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AddChip({ label, onPress, height = 38 }: { label: string; onPress: () => void; height?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height,
        borderRadius: 999,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: parent.color.border2,
        backgroundColor: 'transparent',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 15,
        opacity: pressed ? 0.88 : 1,
      })}>
      <Icon name="plus-2" size={15} color={parent.color.ink2} />
      <Text variant="chip" style={{ color: parent.color.ink2 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      style={{
        marginTop: 18,
        marginBottom: 8,
        marginHorizontal: 2,
        fontFamily: fontFamily.geist600,
        fontSize: 13,
        lineHeight: 18,
        letterSpacing: 0.26,
        color: parent.color.ink3,
      }}>
      {children}
    </Text>
  );
}

export function useInnerWidth() {
  const layout = useLayout();
  const frame = layout.device === 'tablet' ? Math.min(480, layout.width) : layout.width;
  return frame - layout.pad * 2;
}

export function greatHeading(words: ChildWords) {
  if (words.subject === 'they') return 'And what are they great at?';
  return `And what is ${words.subject} great at?`;
}

export function greatSheetTitle(words: ChildWords) {
  if (words.subject === 'he') return "Something he's great at";
  if (words.subject === 'she') return "Something she's great at";
  if (words.subject === 'they') return "Something they're great at";
  return `Something ${words.subject} is great at`;
}

export function failureText(caught: unknown) {
  return caught instanceof ApiError ? caught.message : messageFor('internal_error');
}
