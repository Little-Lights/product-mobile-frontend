import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cancelAccountDeletion, requestAccountDeletion } from '@/api/endpoints/account';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { useFamily } from '@/queries/use-family';
import { keys } from '@/queries/keys';
import { queryClient } from '@/queries/client';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const { me, children } = useSession();
  const family = useFamily();
  const email = me?.user.email ?? '';
  const myId = me?.user.id ?? 0;
  const others = (family.data?.members ?? []).filter(
    (member) => member.is_owner !== true && !(myId > 0 && member.user_id === myId),
  );
  const [typed, setTyped] = useState('');
  const [ack, setAck] = useState(false);
  const [needAck, setNeedAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const mustAck = others.length > 0 || needAck;
  const emailOk = typed.trim().toLowerCase() === email.trim().toLowerCase() && email.length > 0;
  const childNames = children.map((child) => firstWord(child.name) || child.name).filter(Boolean);

  const close = () => {
    setTyped('');
    setAck(false);
    setNeedAck(false);
    onClose();
  };

  const remove = async () => {
    if (!emailOk || (mustAck && !ack) || busy) return;
    setBusy(true);
    try {
      await requestAccountDeletion({
        confirm_email: typed.trim(),
        acknowledge_family_removal: mustAck ? ack : true,
      });
      await queryClient.invalidateQueries({ queryKey: keys.accountDeletion });
      toast.show({
        title: 'Removed after 30 days',
        detail: 'You can change your mind until then.',
        dock: 'screen',
      });
      close();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'family_has_members') {
        setNeedAck(true);
      }
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <Text variant="h3">Delete my account</Text>
      <Text variant="t2" style={{ marginTop: 6 }}>
        Removed after 30 days. You can change your mind until then.
      </Text>
      {childNames.length ? (
        <Text variant="t2" style={{ marginTop: 10 }}>
          This removes the family for {childNames.join(', ')}.
        </Text>
      ) : null}
      {others.length ? (
        <View style={{ marginTop: 10, gap: 4 }}>
          {others.map((member, index) => (
            <Text key={`${member.member_id ?? member.email ?? index}`} variant="t1">
              {member.name?.trim() || member.label?.trim() || member.email?.trim() || 'Family'}
            </Text>
          ))}
        </View>
      ) : null}
      {mustAck ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: ack }}
          onPress={() => setAck((value) => !value)}
          style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 14 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 1.5,
              borderColor: ack ? parent.color.ink : parent.color.border2,
              backgroundColor: ack ? parent.color.ink : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {ack ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
          </View>
          <Text variant="t2" style={{ flex: 1 }}>
            I understand this removes the family for everyone.
          </Text>
        </Pressable>
      ) : null}
      <View style={{ marginTop: 14 }}>
        <TextField label="Your email" value={typed} onChangeText={setTyped} autoCapitalize="none" keyboardType="email-address" />
      </View>
      <View style={{ marginTop: 16 }}>
        <Button
          label="Delete my account"
          variant="red"
          loading={busy}
          disabled={!emailOk || (mustAck && !ack)}
          onPress={() => void remove()}
        />
      </View>
    </BottomSheet>
  );
}

export function useKeepAccount() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const keep = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await cancelAccountDeletion();
      await queryClient.invalidateQueries({ queryKey: keys.accountDeletion });
      toast.show({ title: 'Your account stays', dock: 'screen' });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setBusy(false);
    }
  };
  return { keep, busy };
}
