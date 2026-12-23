import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { acceptInvitation, previewInvitation, requestInvitation, updateMemberLabel } from '@/api/endpoints/invites';
import { updateProfileName } from '@/api/endpoints/me';
import { ApiError, messageFor } from '@/api/errors';
import { normalizeInviteCode } from '@/api/invite-code';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { Banner, OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { House, Paper } from '@/features/onboarding/auth-screens';
import { WhiteCard } from '@/features/care/lighthouse-parts';
import { roleCanDo, roleLabel } from '@/features/family/format';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { clearInvite, emailMatchesHint, holdInvite, peekInvite, type HeldInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

const ink = parent.color.ink;
const ink2 = parent.color.ink2;
const ink3 = parent.color.ink3;

const art = {
  day: require('../../../assets/images/onboarding/ico-u-day.png'),
  shares: require('../../../assets/images/onboarding/ico-u-shares.png'),
  calm: require('../../../assets/images/onboarding/ico-u-calm.png'),
  invite: require('../../../assets/images/onboarding/ico-u-invite.png'),
  lessons: require('../../../assets/images/onboarding/ico-a-talk.png'),
  notes: require('../../../assets/images/onboarding/ico-note.png'),
  folder: require('../../../assets/images/ico-folder.png'),
  family: require('../../../assets/images/ico-family.png'),
  clock: require('../../../assets/images/onboarding/ico-clock.png'),
  sent: require('../../../assets/images/onboarding/ico-u-sent.png'),
  mail: require('../../../assets/images/ico-mail.png'),
} as const;

type ArtId = keyof typeof art;

const CLOSE_ROLES = new Set(['PARENT', 'FAMILY', 'GUARDIAN', 'CARER']);

function roleAs(role: string): string {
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

function possessive(name: string, tail: string): string {
  return name ? `${name}'s ${tail}` : `Their ${tail}`;
}

function blockedCopy(state: string): string | null {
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

type SeeLine = { icon: ArtId; title: string; line: string };

function seeLines(invite: HeldInvite): SeeLine[] {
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

function Art({ id, size }: { id: ArtId; size: number }) {
  return <Image source={art[id]} style={{ width: size, height: size }} contentFit="contain" />;
}

function Ring({ name, size, ring, color }: { name: string; size: number; ring: number; color: string }) {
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

function Glow({ size }: { size: number }) {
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

function LinkLine({ pre, link, onPress }: { pre: string; link: string; onPress: () => void }) {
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

function Frame({ children }: { children: ReactNode }) {
  const layout = useLayout();
  return (
    <View style={{ width: '100%', maxWidth: layout.device === 'tablet' ? 480 : undefined, alignSelf: 'center', paddingHorizontal: layout.pad }}>
      {children}
    </View>
  );
}

function goAfterPreview(router: ReturnType<typeof useRouter>, signedIn: boolean, hasName: boolean, intent: 'signup' | 'login' = 'signup') {
  if (signedIn) {
    if (!hasName) router.push({ pathname: '/(auth)/your-name', params: { invite: '1' } } as Href);
    else router.push('/(invite)/hi' as Href);
    return;
  }
  router.push({ pathname: '/(auth)/email', params: { intent, invite: '1' } } as Href);
}

function BlockedInvite({ message }: { message: string }) {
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

export function InviteLanding({ code }: { code: string }) {
  const router = useRouter();
  const session = useSession();
  const layout = useLayout();
  const trimmed = normalizeInviteCode(code) ?? code.trim();
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const preview = useQuery({
    queryKey: keys.invitePreview(trimmed),
    queryFn: ({ signal }) => previewInvitation(trimmed, signal),
    enabled: trimmed.length > 0,
    retry: false,
  });

  if (!trimmed) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => router.replace('/(auth)/welcome' as Href)} />
        <EmptyState
          title="This link has no code"
          body="Open the invite from your email, or type the code yourself."
          actionLabel="Join with a code"
          onAction={() => router.replace('/(invite)/join' as Href)}
        />
      </Screen>
    );
  }

  if (preview.isPending) {
    return (
      <Paper>
        <House height={168} top={-78} fade={75} fadeTo="#F7E6CB" />
        <View style={{ paddingTop: 150, paddingHorizontal: layout.pad }}>
          <Frame>
            <SkeletonRows rows={3} />
          </Frame>
        </View>
      </Paper>
    );
  }

  if (preview.isError) {
    const missing =
      preview.error instanceof ApiError &&
      (preview.error.status === 404 || preview.error.code === 'not_found' || preview.error.code === 'invite_not_found');
    if (missing) return <BlockedInvite message="This invite can't be used. Check the code, or ask for a new one." />;
    const offline = preview.error instanceof ApiError && preview.error.code === 'offline';
    return (
      <Screen
        column="onboarding"
        footer={<Button label="Try again" variant="secondary" onPress={() => void preview.refetch()} />}>
        <TopBar onBack={() => router.replace('/(auth)/welcome' as Href)} />
        {offline ? <OfflineBanner onRetry={() => void preview.refetch()} /> : null}
        <View style={{ marginTop: 16 }}>
          <ErrorState
            title="We couldn't open that invite"
            body={preview.error instanceof ApiError ? preview.error.message : messageFor('internal_error')}
            onRetry={() => void preview.refetch()}
          />
        </View>
      </Screen>
    );
  }

  const data = preview.data;
  if (!data) return <BlockedInvite message="This invite can't be used." />;
  if (data.state === 'expired') return <ExpiredInvite inviterName={data.inviterName} />;
  const blocked = blockedCopy(data.state);
  if (blocked) return <BlockedInvite message={blocked} />;

  const inviter = data.inviterName || 'Someone';
  const who = firstWord(data.inviterName) || 'They';
  const child = data.childName || 'their child';
  const ring = '#F7E6CB';
  const signedIn = session.status === 'signed-in';
  const myEmail = session.me?.user.email ?? '';
  const emailOk = !signedIn || !data.emailMasked || emailMatchesHint(myEmail, data.emailMasked);
  const wrongEmail = signedIn && data.emailMasked && !emailOk;
  const role = roleLabel(data.role);
  const canDo = roleCanDo(data.role);

  const startAuth = (intent: 'signup' | 'login') => {
    holdInvite(data);
    goAfterPreview(router, false, false, intent);
  };

  const joinNow = async () => {
    if (joining) return;
    setJoining(true);
    setJoinError('');
    holdInvite(data);
    try {
      if (!session.me?.profile.name?.trim()) {
        router.push({ pathname: '/(auth)/your-name', params: { invite: '1' } } as Href);
        return;
      }
      await finishHeldInvite(session);
      router.replace('/(tabs)/today' as Href);
    } catch (caught) {
      setJoinError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    } finally {
      setJoining(false);
    }
  };

  return (
    <Paper>
      <House height={168} top={-78} fade={75} fadeTo="#F7E6CB" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 150, paddingBottom: 280 }}>
        <Frame>
          <View style={{ width: 140, height: 104, alignSelf: 'center' }}>
            <View style={{ position: 'absolute', left: 38, top: 0 }}>
              <Ring name={data.childName || inviter} size={88} ring={4} color={ring} />
            </View>
            <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
              <Ring name={inviter} size={52} ring={3} color={ring} />
            </View>
          </View>
          <View style={{ marginTop: 12, alignItems: 'center' }}>
            <Text style={{ ...geist('400'), fontSize: 14.5, lineHeight: 20, color: ink2 }}>{inviter} invited you</Text>
            <Text
              accessibilityRole="header"
              style={{
                marginTop: 2,
                ...geist('700'),
                fontSize: layout.width < 360 ? 26 : 29,
                lineHeight: 35,
                letterSpacing: -1,
                color: ink,
                textAlign: 'center',
              }}>
              You're invited to{'\n'}
              {child}'s circle
            </Text>
            <Text
              style={{
                marginTop: 8,
                ...geist('400'),
                fontSize: 15,
                lineHeight: 21,
                color: ink2,
                textAlign: 'center',
                maxWidth: 320,
              }}>
              {who} invited you as <Text style={{ ...geist('700'), fontSize: 15, lineHeight: 21, color: ink }}>{role}</Text>
              {` · ${canDo}`}
            </Text>
          </View>
          <View style={{ marginTop: 16 }}>
            <WhiteCard>
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, alignItems: 'flex-start' }}>
                <Icon name="mail-envelope" size={20} color={ink2} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: ink }}>Invite sent to</Text>
                  <Text style={{ ...geist('400'), fontSize: 13.5, lineHeight: 18, color: ink3, marginTop: 2 }}>
                    {data.emailMasked || 'the email on this invite'}
                  </Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: parent.color.border }} />
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, alignItems: 'flex-start' }}>
                <Icon name="lock-outline" size={20} color={ink2} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: ink }}>
                    Code {data.code} · Valid 24h
                  </Text>
                  <Text style={{ ...geist('400'), fontSize: 13.5, lineHeight: 18, color: ink3, marginTop: 2 }}>
                    Sign up with this email to join
                  </Text>
                </View>
              </View>
            </WhiteCard>
          </View>
          {wrongEmail ? (
            <Text style={{ marginTop: 14, ...geist('500'), fontSize: 14.5, lineHeight: 20, color: parent.color.dangerInk, textAlign: 'center' }}>
              This invite was sent to a different email. Log in with the address it was sent to.
            </Text>
          ) : null}
          {joinError ? (
            <Text style={{ marginTop: 14, ...geist('500'), fontSize: 14.5, lineHeight: 20, color: parent.color.dangerInk, textAlign: 'center' }}>
              {joinError}
            </Text>
          ) : null}
        </Frame>
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingTop: 12,
          paddingBottom: Math.max(layout.insets.bottom, 16),
          alignItems: 'center',
        }}>
        <View style={{ width: '100%', maxWidth: layout.device === 'tablet' ? 480 : undefined, paddingHorizontal: layout.pad, gap: 10 }}>
          {wrongEmail ? (
            <Button
              label="Use a different email"
              onPress={() => {
                holdInvite(data);
                void session.signOutQuiet().then(() => {
                  router.replace({ pathname: '/(auth)/email', params: { intent: 'login', invite: '1' } } as Href);
                });
              }}
            />
          ) : signedIn && emailOk ? (
            <Button
              label={`Join ${child}'s circle`}
              loading={joining}
              disabled={joining}
              onPress={() => void joinNow()}
            />
          ) : (
            <>
              <Button label="Create account & join" onPress={() => startAuth('signup')} />
              <Button
                label="I already have an account — Log in"
                variant="white"
                onPress={() => startAuth('login')}
              />
            </>
          )}
        </View>
      </View>
    </Paper>
  );
}

export function JoinFamily() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const normalized = normalizeInviteCode(code);

  async function join() {
    if (!normalized) return;
    setSending(true);
    setError('');
    setOffline(false);
    try {
      const preview = await previewInvitation(normalized);
      if (preview.state === 'expired') {
        router.push({ pathname: '/(invite)/expired', params: { who: preview.inviterName } } as Href);
        return;
      }
      const blocked = blockedCopy(preview.state);
      if (blocked) {
        setError(blocked);
        return;
      }
      holdInvite(preview);
      router.push(`/i/${encodeURIComponent(normalized)}` as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') {
        setOffline(true);
      } else {
        setError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen
      column="onboarding"
      keyboard
      footer={<LinkLine pre="No invite yet? " link="Ask for one" onPress={() => router.push('/(invite)/ask' as Href)} />}>
      <TopBar onBack={() => router.back()} />
      <View style={{ marginTop: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: fontFamily.geist600, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: ink }}>
          Join a family
        </Text>
        <Text style={{ marginTop: 8, fontFamily: fontFamily.geist400, fontSize: 16, lineHeight: 23, letterSpacing: -0.1, color: ink2 }}>
          Open the invite link from your email on this phone. It brings you straight in.
        </Text>
      </View>
      {offline ? (
        <View style={{ marginTop: 16 }}>
          <OfflineBanner onRetry={() => void join()} />
        </View>
      ) : null}
      <View
        style={{
          marginTop: 20,
          padding: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 14,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <Art id="invite" size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: ink }}>
            {'Look for \u201Cinvited you to Little Lights\u201D'}
          </Text>
          <Text style={{ marginTop: 2, fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 18, color: ink3 }}>
            It comes from hello@littlelights.app
          </Text>
        </View>
      </View>
      <View style={{ marginTop: 26, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: parent.color.border2 }} />
        <Text style={{ fontFamily: fontFamily.geist400, fontSize: 13, lineHeight: 18, color: ink3 }}>or</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: parent.color.border2 }} />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Invite code"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            setError('');
            setOffline(false);
          }}
          placeholder="e.g. LL-8492"
          autoCapitalize="characters"
          returnKeyType="go"
          onSubmit={() => void join()}
          maxLength={12}
          hint="It's in the same email, under the button."
          error={error}
          fontSize={17}
          letterSpacing={-0.2}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <Button label="Join" variant="secondary" disabled={!normalized || sending} loading={sending} onPress={() => void join()} />
      </View>
    </Screen>
  );
}

export function WhoInvited() {
  const router = useRouter();
  const session = useSession();
  const invite = peekInvite();
  if (!invite) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => router.back()} />
        <EmptyState
          title="No invite yet"
          body="Type the code from your email, then we'll show who sent it."
          actionLabel="Enter a code"
          onAction={() => router.replace('/(invite)/join' as Href)}
        />
      </Screen>
    );
  }
  if (invite.state === 'expired') return <ExpiredInvite inviterName={invite.inviterName} />;
  const blocked = blockedCopy(invite.state);
  if (blocked) return <BlockedInvite message={blocked} />;
  const who = firstWord(invite.inviterName) || 'Someone';
  const lines = seeLines(invite);
  const ring = parent.color.bg;
  return (
    <Screen
      column="onboarding"
      footer={
        <Button
          label="Continue with email"
          onPress={() => goAfterPreview(router, session.status === 'signed-in', Boolean(session.me?.profile.name?.trim()))}
        />
      }>
      <TopBar onBack={() => router.back()} />
      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ring name={invite.inviterName || who} size={78} ring={4} color={ring} />
          <View style={{ marginLeft: -16 }}>
            <Ring name={invite.childName || who} size={78} ring={4} color={ring} />
          </View>
        </View>
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 18,
            fontFamily: fontFamily.geist600,
            fontSize: 27,
            lineHeight: 33,
            letterSpacing: -0.8,
            color: ink,
            textAlign: 'center',
          }}>
          {who} invited you to join {invite.childName ? `${invite.childName}'s family` : 'their family'}
        </Text>
        <Text style={{ marginTop: 8, fontSize: 15, lineHeight: 22, color: ink2, textAlign: 'center' }}>
          As <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15, color: ink }}>{roleAs(invite.role)}</Text>
          {invite.emailMasked ? `. Invite for ${invite.emailMasked}` : '.'}
        </Text>
      </View>
      <Text style={{ marginTop: 24, marginBottom: 8, marginHorizontal: 2, fontFamily: fontFamily.geist600, fontSize: 13, lineHeight: 18, color: ink2 }}>
        You'll see
      </Text>
      {lines.length === 0 ? (
        <EmptyState title="Nothing listed yet" body="They choose what you see, and can change it any time." />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {lines.map((row) => (
            <View
              key={row.title}
              style={{
                height: 36,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: parent.color.border2,
                backgroundColor: parent.color.surface,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                paddingLeft: 4,
                paddingRight: 13,
              }}>
              <Art id={row.icon} size={26} />
              <Text style={{ fontFamily: fontFamily.geist500, fontSize: 13.5, color: ink }}>{row.title}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={{ marginTop: 16, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Icon name="info" size={15} color={ink3} />
        <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: ink2 }}>
          Not you, or not expecting this? Just close the app. Nothing is shared until you join.
        </Text>
      </View>
    </Screen>
  );
}

export function InviteHi() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const invite = peekInvite();
  const starting = session.me?.profile.name?.trim() || invite?.label || '';
  const [name, setName] = useState(starting);
  const [draft, setDraft] = useState(starting);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const shown = name.trim() || starting;
  const greeting = firstWord(shown);
  const who = firstWord(invite?.inviterName);
  const child = invite?.childName ?? '';

  if (!invite) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => router.replace('/(auth)/welcome' as Href)} />
        <EmptyState
          title="No invite open"
          body="Open the link from your email, or type the code."
          actionLabel="Join with a code"
          onAction={() => router.replace('/(invite)/join' as Href)}
        />
      </Screen>
    );
  }
  if (invite.state === 'expired') return <ExpiredInvite inviterName={invite.inviterName} />;
  const live = invite;

  async function saveName() {
    const next = draft.trim();
    if (!next || next.length > 80) return;
    setSaving(true);
    try {
      const profile = await updateProfileName(next);
      if (session.me) {
        session.applyMe({
          ...session.me,
          profile: { ...session.me.profile, name: profile.name },
        });
      }
      setName(next);
      setOpen(false);
    } catch (caught) {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setSaving(false);
    }
  }

  async function seeDay() {
    if (!session.me) {
      router.push({ pathname: '/(auth)/email', params: { intent: 'signup', invite: '1' } } as Href);
      return;
    }
    setJoining(true);
    setError('');
    setOffline(false);
    try {
      const accepted = await acceptInvitation(live.code);
      const label = (name.trim() || live.label).trim();
      if (label && accepted.id) {
        try {
          await updateMemberLabel(accepted.id, label);
        } catch (caught) {
          if (!(caught instanceof ApiError) || (caught.status !== 403 && caught.status !== 404)) {
            toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
          }
        }
      }
      await finishHeldInvite(session, accepted.child_id);
      router.replace('/(tabs)/today' as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') setOffline(true);
      else setError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    } finally {
      setJoining(false);
    }
  }

  const ring = parent.color.bg;
  return (
    <Screen
      column="onboarding"
      footer={
        <Button
          label={child ? `See ${child}'s day` : 'See their day'}
          disabled={joining}
          loading={joining}
          onPress={() => void seeDay()}
        />
      }>
      <TopBar
        onBack={() => {
          const email = session.me?.user.email ?? '';
          if (email && invite.emailMasked && !emailMatchesHint(email, invite.emailMasked)) clearInvite();
          router.back();
        }}
      />
      <View style={{ alignItems: 'center', marginTop: 44 }}>
        <View style={{ width: 124, height: 124 }}>
          <View style={{ position: 'absolute', left: -53, top: -53 }} pointerEvents="none">
            <Glow size={230} />
          </View>
          <View style={{ ...shadow('e3'), borderRadius: 62 }}>
            <Avatar name={shown} size={124} />
          </View>
          <View
            style={{
              position: 'absolute',
              right: 0,
              bottom: 4,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: ink,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 3,
              borderColor: ring,
            }}>
            <Icon name="camera" size={17} color="#FFFFFF" />
          </View>
        </View>
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 22,
            fontFamily: fontFamily.geist600,
            fontSize: 44,
            lineHeight: 50,
            letterSpacing: -1.6,
            color: ink,
            textAlign: 'center',
          }}>
          Hi{' '}
          <Text style={{ fontFamily: fontFamily.serifItalic, fontSize: 52, lineHeight: 52, letterSpacing: -0.5, color: ink }}>{greeting}</Text>
        </Text>
        <Text style={{ marginTop: 6, fontSize: 16, lineHeight: 23, color: ink2, textAlign: 'center' }}>
          {who ? `${who} and the family will see you as` : 'The family will see you as'}
          {'\n'}
          <Text style={{ fontFamily: fontFamily.geist600, color: ink }}>{shown}</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change name"
          onPress={() => {
            setDraft(shown);
            setOpen(true);
          }}
          style={({ pressed }) => ({
            marginTop: 16,
            height: 38,
            paddingHorizontal: 15,
            borderRadius: 999,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            opacity: pressed ? 0.85 : 1,
          })}>
          <Icon name="edit-pencil" size={15} color={ink} />
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 14.5, color: ink }}>Change name</Text>
        </Pressable>
      </View>
      {offline ? (
        <View style={{ marginTop: 16 }}>
          <OfflineBanner onRetry={() => void seeDay()} />
        </View>
      ) : null}
      {error ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15, lineHeight: 21, color: parent.color.dangerInk }}>{error}</Text>
          <Button
            label="Use a different email"
            variant="secondary"
            onPress={() => {
              void session.signOutQuiet().then(() => {
                router.replace({ pathname: '/(auth)/email', params: { intent: 'signup', invite: '1' } } as Href);
              });
            }}
          />
        </View>
      ) : null}
      <View
        style={{
          marginTop: 40,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <View style={{ flexDirection: 'row' }}>
          <Ring name={child || shown} size={40} ring={2} color="#FFFFFF" />
          <View style={{ marginLeft: -9 }}>
            <Ring name={invite.inviterName || who || shown} size={40} ring={2} color="#FFFFFF" />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: ink }}>
            {child ? `You're joining ${child}'s family` : "You're joining their family"}
          </Text>
          <Text style={{ marginTop: 2, fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 18, color: ink3 }}>
            {invite.inviterName ? `Invited by ${invite.inviterName}` : 'Invited to this family'}
          </Text>
        </View>
      </View>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <Text accessibilityRole="header" style={{ fontFamily: fontFamily.geist600, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: ink }}>
          What should we call you?
        </Text>
        <View style={{ height: 16 }} />
        <TextField
          label="Your name"
          value={draft}
          onChangeText={setDraft}
          autoFocus
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="done"
          onSubmit={() => void saveName()}
          maxLength={80}
        />
        <View style={{ height: 16 }} />
        <Button label="Save" disabled={!draft.trim() || draft.trim().length > 80 || saving} loading={saving} onPress={() => void saveName()} />
      </BottomSheet>
    </Screen>
  );
}

function searchParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

function emailOk(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function backOrStart(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace('/(auth)/welcome' as Href);
}

function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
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

export function ExpiredInvite({ inviterName }: { inviterName: string }) {
  const router = useRouter();
  const online = useOnline();
  const who = firstWord(inviterName);
  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ width: '100%', gap: 30 }}>
          <Button
            label={who ? `Ask ${who} for a new invite` : 'Ask for a new invite'}
            onPress={() =>
              router.push({
                pathname: '/(invite)/ask',
                params: who ? { who } : {},
              } as Href)
            }
          />
          <Button label="I have a code" variant="secondary" onPress={() => router.push('/(invite)/join' as Href)} />
        </View>
      }>
      <TopBar onBack={() => backOrStart(router)} />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 60, alignItems: 'center' }}>
        <Art id="clock" size={96} />
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 18,
            fontFamily: fontFamily.geist600,
            fontSize: 27,
            lineHeight: 32,
            letterSpacing: -0.8,
            color: ink,
            textAlign: 'center',
          }}>
          This invite has run out
        </Text>
        <Text
          style={{
            marginTop: 8,
            marginHorizontal: 10,
            fontFamily: fontFamily.geist400,
            fontSize: 15,
            lineHeight: 22,
            color: ink2,
            textAlign: 'center',
          }}>
          {who
            ? `Invites work for 24 hours. ${who} can send you a new one in a tap.`
            : 'Invites work for 24 hours. They can send you a new one in a tap.'}
        </Text>
      </View>
    </Screen>
  );
}

export function AskInvite() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ who?: string; name?: string; email?: string; parent?: string }>();
  const who = firstWord(searchParam(params.who));
  const [name, setName] = useState(() => searchParam(params.name));
  const [email, setEmail] = useState(() => searchParam(params.email));
  const [parentEmail, setParentEmail] = useState(() => searchParam(params.parent));
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [parentError, setParentError] = useState('');
  const [formError, setFormError] = useState('');
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const filled = Boolean(name.trim() && email.trim() && parentEmail.trim());

  async function send() {
    const nextName = name.trim().replace(/\s+/g, ' ');
    const nextEmail = email.trim();
    const nextParent = parentEmail.trim();
    const nameProblem = !nextName ? 'Add your name' : nextName.length > 80 ? 'Use 80 characters or fewer' : '';
    const emailProblem = emailOk(nextEmail) ? '' : "That email doesn't look right";
    const parentProblem = !emailOk(nextParent)
      ? "That email doesn't look right"
      : nextEmail.toLowerCase() === nextParent.toLowerCase()
        ? "You can't send a request to yourself."
        : '';
    setNameError(nameProblem);
    setEmailError(emailProblem);
    setParentError(parentProblem);
    setFormError('');
    setOffline(false);
    if (nameProblem || emailProblem || parentProblem) return;
    setSending(true);
    try {
      await requestInvitation({
        requester_name: nextName,
        requester_email: nextEmail,
        parent_email: nextParent,
      });
      router.push({
        pathname: '/(invite)/sent',
        params: { parent: nextParent, email: nextEmail, ...(who ? { who } : {}) },
      } as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') setOffline(true);
      else if (caught instanceof ApiError && caught.code === 'same_email') setParentError(caught.message);
      else setFormError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen
      column="onboarding"
      keyboard
      footer={<Button label="Send request" disabled={!filled || sending} loading={sending} onPress={() => void send()} />}>
      <TopBar onBack={() => backOrStart(router)} />
      <View style={{ marginTop: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: fontFamily.geist600, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: ink }}>
          Ask for an invite
        </Text>
        <Text style={{ marginTop: 8, fontFamily: fontFamily.geist400, fontSize: 16, lineHeight: 23, letterSpacing: -0.1, color: ink2 }}>
          We'll email the parent for you. Nothing is shared until they add you.
        </Text>
      </View>
      {!online || offline ? (
        <View style={{ marginTop: 16 }}>
          <Banner body="You're offline. We'll keep trying." actionLabel="Try again" onAction={() => void send()} />
        </View>
      ) : null}
      {formError ? (
        <Text style={{ marginTop: 16, fontFamily: fontFamily.geist600, fontSize: 15, lineHeight: 21, color: parent.color.dangerInk }}>
          {formError}
        </Text>
      ) : null}
      <View style={{ marginTop: 22 }}>
        <TextField
          label="Your name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setNameError('');
            setFormError('');
          }}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          maxLength={80}
          fontSize={17}
          letterSpacing={-0.2}
          error={nameError}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Your email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setEmailError('');
            setFormError('');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          maxLength={254}
          fontSize={17}
          letterSpacing={-0.2}
          error={emailError}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Parent's email"
          value={parentEmail}
          onChangeText={(value) => {
            setParentEmail(value);
            setParentError('');
            setFormError('');
            setOffline(false);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="off"
          textContentType="none"
          returnKeyType="send"
          onSubmit={() => void send()}
          maxLength={254}
          fontSize={17}
          letterSpacing={-0.2}
          hint="The parent who looks after the child's space."
          error={parentError}
        />
      </View>
    </Screen>
  );
}

export function RequestSent() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ parent?: string; email?: string; who?: string }>();
  const parentEmail = searchParam(params.parent);
  const requesterEmail = searchParam(params.email);
  const who = firstWord(searchParam(params.who));

  if (!parentEmail || !requesterEmail) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => backOrStart(router)} />
        {!online ? (
          <View style={{ marginTop: 8 }}>
            <Banner body="You're offline. We'll keep trying." />
          </View>
        ) : null}
        <View style={{ marginTop: 16 }}>
          <EmptyState
            title="No request yet"
            body="Ask a parent for an invite, and we'll email them."
            actionLabel="Ask for an invite"
            onAction={() => router.replace('/(invite)/ask' as Href)}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      column="onboarding"
      footer={
        <>
          <Button
            label="Done"
            onPress={() =>
              router.push({
                pathname: '/(invite)/waiting',
                params: { email: requesterEmail, ...(who ? { who } : {}) },
              } as Href)
            }
          />
          <QuietButton
            label="Send to a different email"
            onPress={() => {
              if (router.canGoBack()) router.back();
              else {
                router.replace({
                  pathname: '/(invite)/ask',
                  params: { email: requesterEmail, parent: parentEmail, ...(who ? { who } : {}) },
                } as Href);
              }
            }}
          />
        </>
      }>
      <TopBar />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 110, width: 124, height: 124, alignSelf: 'center' }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 220, height: 220, left: -48, top: -50 }}>
          <Glow size={220} />
        </View>
        <Image source={art.sent} style={{ width: 124, height: 124, zIndex: 1 }} contentFit="contain" />
      </View>
      <View style={{ marginTop: 24, alignItems: 'center' }}>
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: fontFamily.geist600,
            fontSize: 30,
            lineHeight: 36,
            letterSpacing: -1,
            color: ink,
            textAlign: 'center',
          }}>
          Request sent
        </Text>
        <Text
          style={{
            marginTop: 8,
            fontFamily: fontFamily.geist400,
            fontSize: 16,
            lineHeight: 23,
            letterSpacing: -0.1,
            color: ink2,
            textAlign: 'center',
          }}>
          We emailed <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 23, color: ink }}>{parentEmail}</Text>
          {`. When they add you, your invite will arrive at ${requesterEmail}.`}
        </Text>
      </View>
      <View
        style={{
          marginTop: 24,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <Icon name="lock-outline" size={20} color={ink2} />
        <Text style={{ flex: 1, fontFamily: fontFamily.geist400, fontSize: 14, lineHeight: 19, color: ink2 }}>
          Until then, you won't see anything about their child.
        </Text>
      </View>
    </Screen>
  );
}

export function AskedWaiting() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ email?: string; who?: string }>();
  const email = searchParam(params.email);
  const who = firstWord(searchParam(params.who));
  const [opening, setOpening] = useState(false);
  const [mailError, setMailError] = useState('');

  async function openMail() {
    setMailError('');
    setOpening(true);
    const target = Platform.OS === 'ios' ? 'message://' : 'mailto:';
    try {
      await Linking.openURL(target);
    } catch {
      try {
        if (target !== 'mailto:') await Linking.openURL('mailto:');
        else setMailError("We couldn't open the email app.");
      } catch {
        setMailError("We couldn't open the email app.");
      }
    } finally {
      setOpening(false);
    }
  }

  if (!email) {
    return (
      <Screen column="onboarding">
        <TopBar onBack={() => backOrStart(router)} />
        {!online ? (
          <View style={{ marginTop: 8 }}>
            <Banner body="You're offline. We'll keep trying." />
          </View>
        ) : null}
        <View style={{ marginTop: 16 }}>
          <EmptyState
            title="No request yet"
            body="Ask a parent for an invite, and we'll email them."
            actionLabel="Ask for an invite"
            onAction={() => router.replace('/(invite)/ask' as Href)}
          />
        </View>
      </Screen>
    );
  }

  const asked = who || 'them';
  return (
    <Screen
      column="onboarding"
      footer={
        <View style={{ width: '100%', gap: 30 }}>
          <Button label="Open email app" icon="mail-envelope" loading={opening} onPress={() => void openMail()} />
          <Button label="Back to start" variant="secondary" onPress={() => router.replace('/(auth)/welcome' as Href)} />
        </View>
      }>
      <TopBar onBack={() => backOrStart(router)} />
      {!online ? (
        <View style={{ marginTop: 8 }}>
          <Banner body="You're offline. We'll keep trying." />
        </View>
      ) : null}
      <View style={{ marginTop: 60, alignItems: 'center' }}>
        <Art id="mail" size={96} />
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 18,
            fontFamily: fontFamily.geist600,
            fontSize: 27,
            lineHeight: 32,
            letterSpacing: -0.8,
            color: ink,
            textAlign: 'center',
          }}>
          {`We've asked ${asked}`}
        </Text>
        <Text
          style={{
            marginTop: 8,
            marginHorizontal: 8,
            fontFamily: fontFamily.geist400,
            fontSize: 15,
            lineHeight: 22,
            color: ink2,
            textAlign: 'center',
          }}>
          {who
            ? `When she says yes, you'll get an email at ${email} with your invite. You can close the app until then.`
            : `When they say yes, you'll get an email at ${email} with your invite. You can close the app until then.`}
        </Text>
      </View>
      {mailError ? (
        <Text
          style={{
            marginTop: 16,
            fontFamily: fontFamily.geist600,
            fontSize: 15,
            lineHeight: 21,
            color: parent.color.dangerInk,
            textAlign: 'center',
          }}>
          {mailError}
        </Text>
      ) : null}
    </Screen>
  );
}
