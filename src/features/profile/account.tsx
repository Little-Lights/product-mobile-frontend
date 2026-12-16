import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { getAccountDeletion } from '@/api/endpoints/account';
import { updateProfileName } from '@/api/endpoints/me';
import { ApiError, messageFor } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { roleLabel } from '@/features/family/format';
import { DeleteAccountSheet, useKeepAccount } from '@/features/profile/delete-sheet';
import { InfoRow, SectionLabel } from '@/features/profile/parts';
import { keys } from '@/queries/keys';
import { useFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function roleLine(
  role: string | null | undefined,
  child: string,
  canManage: boolean | undefined,
  ready: boolean,
): string {
  if (!ready) return '';
  const code = (role ?? '').trim().toUpperCase();
  const parentRole = code === 'PARENT' || code === 'OWNER' || (canManage === true && !code);
  if (parentRole && child) return `Parent of ${child}`;
  if (code) return roleLabel(role);
  return child ? `Parent of ${child}` : '';
}

export function AccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { me, activeChild, applyMe, signOut } = useSession();
  const family = useFamily();
  const deletion = useQuery({
    queryKey: keys.accountDeletion,
    queryFn: ({ signal }) => getAccountDeletion(signal),
  });
  const keep = useKeepAccount();
  const [sheet, setSheet] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState(me?.profile.name?.trim() ?? '');
  const [saving, setSaving] = useState(false);
  const name = me?.profile.name?.trim() || '';
  const child = firstWord(activeChild?.name);
  const pending = deletion.data?.pending === true;

  const openName = () => {
    setDraft(name);
    setSheet(true);
  };

  const saveName = async () => {
    const next = draft.trim();
    if (!next || !me || saving) return;
    setSaving(true);
    try {
      const profile = await updateProfileName(next);
      applyMe({
        ...me,
        profile: { ...me.profile, name: profile.name ?? next },
      });
      setSheet(false);
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Your account" onBack={() => router.back()} />
      {!online ? <OfflineBanner onRetry={() => void deletion.refetch()} /> : null}
      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 18 }}>
        <View>
          <Avatar name={name} size={84} />
          <View
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="camera" size={14} color={parent.color.ink} />
          </View>
        </View>
        <Text variant="t2" style={{ marginTop: 8 }}>
          Change photo
        </Text>
      </View>
      <List>
        <InfoRow title="Name" detail={name || undefined} onPress={openName} />
        <InfoRow
          title="Email"
          detail={me?.user.email ? `${me.user.email}\nYou sign in with this` : 'You sign in with this'}
        />
        <InfoRow title="Role" detail={roleLine(family.data?.my_role, child, family.data?.can_manage, family.isSuccess)} last />
      </List>
      <SectionLabel>Signing out</SectionLabel>
      <List>
        <InfoRow title="Sign out on this phone" onPress={() => void signOut()} />
        <InfoRow title="Sign out everywhere" detail="Use this if you lost a phone" last />
      </List>
      <View style={{ marginTop: 16 }}>
        <List>
          <InfoRow
            title="Delete my account"
            detail={
              pending && typeof deletion.data?.days_left === 'number'
                ? `${deletion.data.days_left} days left. You can change your mind until then.`
                : 'Removed after 30 days. You can change your mind until then.'
            }
            danger
            last
            onPress={() => setDeleting(true)}
          />
        </List>
      </View>
      {pending ? (
        <View style={{ marginTop: 12 }}>
          <Button label="Keep my account" variant="secondary" loading={keep.busy} onPress={() => void keep.keep()} />
        </View>
      ) : null}
      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text variant="h3">Your name</Text>
        <Text variant="t2" style={{ marginTop: 6, marginBottom: 12 }}>
          Your family sees this name.
        </Text>
        <TextField label="Full name" value={draft} onChangeText={setDraft} autoFocus />
        <View style={{ marginTop: 16 }}>
          <Button label="Save" loading={saving} disabled={!draft.trim()} onPress={() => void saveName()} />
        </View>
      </BottomSheet>
      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}
