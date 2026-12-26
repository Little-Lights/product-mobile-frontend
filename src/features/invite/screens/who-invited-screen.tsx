import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { peekInvite } from '@/session/invite-hold';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  Art,
  BlockedInvite,
  Ring,
  blockedCopy,
  goAfterPreview,
  ink,
  ink2,
  ink3,
  roleAs,
  seeLines,
} from '@/features/invite/components/invite-chrome';
import { ExpiredInvite } from '@/features/invite/screens/expired-invite-screen';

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
