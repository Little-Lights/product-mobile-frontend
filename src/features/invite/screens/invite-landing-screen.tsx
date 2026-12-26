import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { previewInvitation } from '@/api/endpoints/invites';
import { ApiError, messageFor } from '@/api/errors';
import { normalizeInviteCode } from '@/api/invite-code';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { House, Paper, houseBand } from '@/features/auth/components/auth-chrome';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { roleCanDo, roleLabel } from '@/features/family/lib/format';
import { keys } from '@/queries/keys';
import { emailMatchesHint, holdInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';
import {
  BlockedInvite,
  Frame,
  Ring,
  blockedCopy,
  goAfterPreview,
  ink,
  ink2,
  ink3,
} from '@/features/invite/components/invite-chrome';
import { ExpiredInvite } from '@/features/invite/screens/expired-invite-screen';

export function InviteLanding({ code }: { code: string }) {
  const router = useRouter();
  const session = useSession();
  const layout = useLayout();
  const heroPad = Math.max(150, houseBand(168, layout.width) - 18);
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
        <View style={{ paddingTop: heroPad, paddingHorizontal: layout.pad }}>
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
        style={{ zIndex: 1 }}
        contentContainerStyle={{ paddingTop: heroPad, paddingBottom: 280 }}>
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
          zIndex: 2,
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
