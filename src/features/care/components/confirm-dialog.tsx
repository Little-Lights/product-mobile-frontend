import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { CenterDialog } from '@/features/care/components/medicines-dialogs';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export function ConfirmDeleteDialog({
  visible,
  title,
  body,
  keepLabel,
  deleteLabel,
  onKeep,
  onDelete,
}: {
  visible: boolean;
  title: string;
  body: string;
  keepLabel: string;
  deleteLabel: string;
  onKeep: () => void;
  onDelete: () => void;
}) {
  return (
    <CenterDialog visible={visible} onClose={onKeep}>
      <Text style={{ ...geist('700'), fontSize: 20, lineHeight: 26, color: parent.color.ink, textAlign: 'center' }}>{title}</Text>
      <Text variant="small" style={{ marginTop: 8, textAlign: 'center', color: parent.color.ink2 }}>
        {body}
      </Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        <Button label={keepLabel} onPress={onKeep} />
        <Button
          label={deleteLabel}
          variant="red-soft"
          onPress={onDelete}
          style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
        />
      </View>
    </CenterDialog>
  );
}
