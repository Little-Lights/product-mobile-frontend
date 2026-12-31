import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { IconButton } from '@/components/ui/top-bar';
import { HeaderBack, HeaderPill } from '@/features/care/components/lighthouse-parts';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { Pressable, View } from 'react-native';

export function CarePageHeader({
  title,
  childName,
  onBack,
  onAdd,
  onEdit,
  addLabel,
  showChildLine = true,
}: {
  title: string;
  childName: string;
  child: ChildRead | null;
  onBack: () => void;
  onAdd?: () => void;
  onEdit?: () => void;
  addLabel?: string;
  showChildLine?: boolean;
}) {
  return (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 108, alignItems: 'flex-start' }}>
          <HeaderBack onPress={onBack} />
        </View>
        <Text
          style={{ ...geist('700'), flex: 1, textAlign: 'center', fontSize: 17, letterSpacing: -0.3, color: parent.color.ink }}
          numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 108, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          {onAdd && addLabel ? <HeaderPill label={addLabel} onPress={onAdd} /> : null}
          {onAdd && !addLabel ? <IconButton name="plus-2" label="Add" onPress={onAdd} size={36} iconSize={18} /> : null}
          {onEdit ? <HeaderPill label="Edit" onPress={onEdit} /> : null}
        </View>
      </View>
      {showChildLine ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
          <Avatar name={childName} size={18} />
          <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {childName}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function SheetTopBar({
  title,
  childName,
  saveLabel = 'Save',
  canSave,
  hideSave,
  onCancel,
  onSave,
}: {
  title: string;
  childName: string;
  saveLabel?: string;
  canSave: boolean;
  hideSave?: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
      <HeaderPill label={hideSave ? 'Close' : 'Cancel'} onPress={onCancel} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{title}</Text>
        <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {childName}</Text>
      </View>
      {hideSave ? (
        <View style={{ width: 64 }} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saveLabel}
          disabled={!canSave}
          onPress={onSave}
          style={{
            height: 34,
            paddingHorizontal: 14,
            borderRadius: 999,
            backgroundColor: canSave ? parent.color.primary : parent.color.track,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.onPrimary }}>{saveLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function SectionHead({ left, right }: { left: string; right?: string }) {
  return (
    <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
      <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>{left}</Text>
      {right ? <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{right}</Text> : null}
    </View>
  );
}
