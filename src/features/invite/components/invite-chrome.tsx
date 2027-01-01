import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { Avatar } from '@/components/ui/avatar';
import { type HeldInvite } from '@/session/invite-hold';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

export const ink = parent.color.ink;
export const ink2 = parent.color.ink2;
export const ink3 = parent.color.ink3;

export const art = {
  day: require('../../../../assets/optimized/family/day.webp'),
  shares: require('../../../../assets/optimized/onboarding/ico-u-shares.webp'),
  calm: require('../../../../assets/optimized/onboarding/ico-u-calm.webp'),
  invite: require('../../../../assets/optimized/onboarding/ico-u-invite.webp'),
  lessons: require('../../../../assets/optimized/family/lessons.webp'),
  notes: require('../../../../assets/optimized/add/note.webp'),
  folder: require('../../../../assets/optimized/ico-folder.webp'),
  family: require('../../../../assets/optimized/ico-family.webp'),
  clock: require('../../../../assets/optimized/onboarding/ico-clock.webp'),
  sent: require('../../../../assets/optimized/onboarding/ico-u-sent.webp'),
  mail: require('../../../../assets/optimized/ico-mail.webp'),
} as const;

export type ArtId = keyof typeof art;

export const CLOSE_ROLES = new Set(['PARENT', 'FAMILY', 'GUARDIAN', 'CARER']);

export function roleAs(role: string): string {
  switch (role) {
    case 'FAMILY':
      return 'family';
    case 'PARENT':
      return 'a parent';
    case 'GUARDIAN':
      return 'a guardian';
    case 'CARER':
      return 'a carer';
    case 'THERAPIST':
      return 'Therapist';
    case 'SCHOOL':
      return 'School';
    case 'EXTERNAL_ACCESS':
      return 'a visitor';
    default:
      return role ? role.toLowerCase() : 'family';
  }
}

export function possessive(name: string, tail: string): string {
  return name ? `${name}'s ${tail}` : `Their ${tail}`;
}

export function blockedCopy(state: string): string | null {
  switch (state) {
    case 'pending':
    case 'ok':
      return null;
    case 'expired':
      return 'This invite has run out. Invites last 24 hours, so ask them to send it again.';
    case 'cancelled':
    case 'revoked':
      return 'This invite was cancelled. Ask them for a new one.';
    case 'accepted':
    case 'used':
      return 'This invite has already been used.';
    default:
      return "This invite can't be used.";
  }
}

export type SeeLine = { icon: ArtId; title: string; line: string };

export function seeLines(invite: HeldInvite): SeeLine[] {
  const day = possessive(invite.childName, 'day');
  const who = firstWord(invite.inviterName);
  const shares = who ? `What ${who} shares` : 'What they share';
  if (invite.flagsKnown) {
    const rows: SeeLine[] = [];
    if (invite.canDay) rows.push({ icon: 'day', title: day, line: 'Routines, practice and little wins' });
    if (invite.canNotes) rows.push({ icon: 'shares', title: shares, line: 'Notes, photos and updates' });
    if (invite.canCalmPlan) rows.push({ icon: 'calm', title: possessive(invite.childName, 'calm plan'), line: 'What helps in a tricky moment' });
    if (invite.canPassport) rows.push({ icon: 'family', title: 'Passport', line: 'What you were invited to see' });
    if (invite.canDocuments) rows.push({ icon: 'folder', title: 'Documents', line: 'Reports and letters' });
    return rows;
  }
  if (invite.role && !CLOSE_ROLES.has(invite.role)) {
    return [
      { icon: 'day', title: day, line: 'Routines, practice and little wins' },
      { icon: 'lessons', title: 'Lessons', line: 'Practice shared with you' },
      { icon: 'notes', title: 'Notes', line: 'Notes, photos and updates' },
    ];
  }
  return [
    { icon: 'day', title: day, line: 'Routines, practice and little wins' },
    { icon: 'shares', title: shares, line: 'Notes, photos and updates' },
    { icon: 'calm', title: possessive(invite.childName, 'calm plan'), line: 'What helps in a tricky moment' },
  ];
}

export function Art({ id, size }: { id: ArtId; size: number }) {
  return <Image source={art[id]} style={{ width: size, height: size }} contentFit="contain" />;
}

export function Ring({ name, size, ring, color }: { name: string; size: number; ring: number; color: string }) {
  const outer = size + ring * 2;
  return (
    <View
      style={{
        width: outer,
        height: outer,
        borderRadius: outer / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Avatar name={name} size={size} />
    </View>
  );
}

export function Glow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} pointerEvents="none" style={{ position: 'absolute' }}>
      <Defs>
        <RadialGradient id="inviteGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#F5C66B" stopOpacity="0.45" />
          <Stop offset="0.68" stopColor="#F5C66B" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#inviteGlow)" />
    </Svg>
  );
}

export function LinkLine({ pre, link, onPress }: { pre: string; link: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ fontSize: 15, lineHeight: 21, color: ink2, textAlign: 'center' }}>
        {pre}
        <Text
          style={{
            fontFamily: fontFamily.geist600,
            fontSize: 15,
            color: ink,
            textDecorationLine: 'underline',
            textDecorationColor: parent.color.border2,
          }}>
          {link}
        </Text>
      </Text>
    </Pressable>
  );
}

export function Frame({ children }: { children: ReactNode }) {
  const layout = useLayout();
  return (
    <View style={{ width: '100%', maxWidth: layout.device === 'tablet' ? 480 : undefined, alignSelf: 'center', paddingHorizontal: layout.pad }}>
      {children}
    </View>
  );
}

export function goAfterPreview(router: ReturnType<typeof useRouter>, signedIn: boolean, hasName: boolean, intent: 'signup' | 'login' = 'signup') {
  if (signedIn) {
    if (!hasName) router.push({ pathname: '/(auth)/your-name', params: { invite: '1' } } as Href);
    else router.push('/(invite)/hi' as Href);
    return;
  }
  router.push({ pathname: '/(auth)/email', params: { intent, invite: '1' } } as Href);
}

export function BlockedInvite({ message }: { message: string }) {
  const router = useRouter();
  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ gap: 2 }}>
          <Button label="Ask for one" onPress={() => router.push('/(invite)/ask' as Href)} />
          <Button label="I have a code" variant="secondary" onPress={() => router.push('/(invite)/join' as Href)} />
          <LinkLine pre="" link="Back to start" onPress={() => router.replace('/(auth)/welcome' as Href)} />
        </View>
      }>
      <TopBar onBack={() => router.replace('/(auth)/welcome' as Href)} />
      <View style={{ marginTop: 28, alignItems: 'center', gap: 12, paddingHorizontal: 8 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fontFamily.geist600, fontSize: 22, lineHeight: 28, color: ink, textAlign: 'center' }}>
          This invite can't be used
        </Text>
        <Text style={{ fontSize: 16, lineHeight: 23, color: ink2, textAlign: 'center' }}>{message}</Text>
      </View>
    </Screen>
  );
}
export function searchParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

export function emailOk(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function backOrStart(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace('/(auth)/welcome' as Href);
}

export function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: '100%',
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text style={{ fontFamily: fontFamily.geist500, fontSize: 16, lineHeight: 22, letterSpacing: -0.2, color: ink2 }}>{label}</Text>
    </Pressable>
  );
}
