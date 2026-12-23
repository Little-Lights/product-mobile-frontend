import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function DateSheet({
  visible,
  title,
  value,
  onClose,
  onDone,
}: {
  visible: boolean;
  title: string;
  value: Date | null;
  onClose: () => void;
  onDone: (date: Date) => void;
}) {
  const layout = useLayout();
  const now = new Date();
  const [draft, setDraft] = useState(value ?? new Date(now.getFullYear() - 4, now.getMonth(), now.getDate()));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => setDraft(value ?? new Date(now.getFullYear() - 4, now.getMonth(), now.getDate()))}>
      <View style={{ flex: 1, justifyContent: layout.device === 'tablet' ? 'center' : 'flex-end', alignItems: 'center' }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }}
        />
        <View
          style={{
            backgroundColor: parent.color.bg,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderBottomLeftRadius: layout.device === 'tablet' ? 32 : 0,
            borderBottomRightRadius: layout.device === 'tablet' ? 32 : 0,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
            width: layout.device === 'tablet' ? Math.min(480, layout.width - 48) : '100%',
          }}>
          <View
            style={{
              width: 40,
              height: 5,
              borderRadius: 3,
              backgroundColor: parent.color.border2,
              alignSelf: 'center',
              marginBottom: 14,
            }}
          />
          <Text variant="titleM" style={{ marginBottom: 8 }}>
            {title}
          </Text>
          <DateTimePicker
            value={draft}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={now}
            minimumDate={new Date(now.getFullYear() - 18, now.getMonth(), now.getDate())}
            onChange={(_, selected) => {
              if (!selected) {
                if (Platform.OS === 'android') onClose();
                return;
              }
              setDraft(selected);
              if (Platform.OS === 'android') {
                onDone(selected);
                onClose();
              }
            }}
          />
          {Platform.OS === 'ios' || Platform.OS === 'web' ? (
            <Button
              label="Done"
              onPress={() => {
                onDone(draft);
                onClose();
              }}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
