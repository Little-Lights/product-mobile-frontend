import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { acceptInvitation, updateMemberLabel } from '@/api/endpoints/invites';
import { updateProfileName } from '@/api/endpoints/me';
import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { clearInvite, emailMatchesHint, peekInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  Glow,
  Ring,
  ink,
  ink2,
  ink3,
} from '@/features/invite/components/invite-chrome';
import { ExpiredInvite } from '@/features/invite/screens/expired-invite-screen';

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
