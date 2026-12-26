import { type ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { callPhone } from '@/features/care/components/lighthouse-parts';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

export function CenterDialog({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: parent.color.overlay }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
        <View
          style={{
            backgroundColor: parent.color.surface,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: parent.color.border,
            padding: 20,
            ...shadow('e3'),
          }}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function DoseWarningDialog({
  visible,
  title,
  body,
  parentName,
  phone,
  onCall,
  onKeepSafe,
  onLogAnyway,
}: {
  visible: boolean;
  title: string;
  body: string;
  parentName: string;
  phone: string;
  onCall?: () => void;
  onKeepSafe: () => void;
  onLogAnyway: () => void;
}) {
  return (
    <CenterDialog visible={visible} onClose={onKeepSafe}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: '#FDF1EE',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
          }}>
          <Icon name="alert-circle-red" size={26} color={parent.color.danger} />
        </View>
        <Text style={{ ...geist('700'), fontSize: 20, lineHeight: 26, color: parent.color.ink, textAlign: 'center' }}>{title}</Text>
        <Text variant="small" style={{ marginTop: 8, textAlign: 'center', color: parent.color.ink2 }}>
          {body}
        </Text>
      </View>
      <View style={{ gap: 10, marginTop: 8 }}>
        <Button
          label={phone ? `Call ${parentName} · ${phone}` : `Call ${parentName}`}
          variant="secondary"
          onPress={() => {
            onCall?.();
            void callPhone(phone);
          }}
          style={{ alignSelf: 'stretch', backgroundColor: parent.color.successSoft, borderColor: parent.color.successSoft }}
        />
        <Button label="Keep safe (don't log)" onPress={onKeepSafe} />
        <Button
          label="Log second dose anyway"
          variant="red-soft"
          onPress={onLogAnyway}
          style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
        />
      </View>
    </CenterDialog>
  );
}

export function RemoveMedicineDialog({
  visible,
  medicineName,
  childName,
  lighthouseTitle,
  onKeep,
  onRemove,
}: {
  visible: boolean;
  medicineName: string;
  childName: string;
  lighthouseTitle: string;
  onKeep: () => void;
  onRemove: () => void;
}) {
  return (
    <CenterDialog visible={visible} onClose={onKeep}>
      <Text style={{ ...geist('700'), fontSize: 20, lineHeight: 26, color: parent.color.ink, textAlign: 'center' }}>
        Remove {medicineName} from active list?
      </Text>
      <Text variant="small" style={{ marginTop: 8, textAlign: 'center', color: parent.color.ink2 }}>
        {medicineName} will stop appearing in {childName}&apos;s active Medicines and {lighthouseTitle}. All past dose logs will stay
        safely saved in Dose history.
      </Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        <Button label={`Keep ${medicineName}`} onPress={onKeep} />
        <Button
          label={`Remove ${medicineName}`}
          variant="red-soft"
          onPress={onRemove}
          style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
        />
      </View>
    </CenterDialog>
  );
}
