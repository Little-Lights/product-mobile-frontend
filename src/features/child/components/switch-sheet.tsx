import { useQuery } from '@tanstack/react-query';
import { Pressable, View } from 'react-native';

import { listPeople } from '@/api/endpoints/children';
import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { ageLabel, circlePossessive } from '@/features/child/lib/format';
import { keys } from '@/queries/keys';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export function SwitchChildSheet({
  visible,
  kids,
  activeId,
  onClose,
  onPick,
  onAdd,
}: {
  visible: boolean;
  kids: ChildRead[];
  activeId: number;
  onClose: () => void;
  onPick: (child: ChildRead) => void;
  onAdd: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text variant="h3">Switch child</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="close-x" size={16} color={parent.color.ink} />
        </Pressable>
      </View>
      <View
        style={{
          backgroundColor: parent.color.surface,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: parent.color.border,
          overflow: 'hidden',
          ...shadow('e1'),
        }}>
        {kids.map((child) => (
          <ChildChoice key={child.id} child={child} selected={child.id === activeId} onPress={() => onPick(child)} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a child"
          onPress={onAdd}
          style={({ pressed }) => ({
            minHeight: 72,
            paddingHorizontal: 14,
            paddingVertical: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            borderTopWidth: kids.length ? 1 : 0,
            borderTopColor: parent.color.border,
            backgroundColor: pressed ? parent.color.surface2 : 'transparent',
          })}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: parent.color.border2,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="plus-2" size={18} color={parent.color.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>Add a child</Text>
            <Text variant="t2">Takes about 5 minutes</Text>
          </View>
          <Icon name="chevron-right" size={16} color={parent.color.ink3} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 14, paddingHorizontal: 2 }}>
        <Icon name="lock-outline" size={15} color={parent.color.ink3} />
        <Text variant="small" style={{ flex: 1 }}>
          Each child has their own circle and privacy settings. Nothing is shared between them.
        </Text>
      </View>
    </BottomSheet>
  );
}

function ChildChoice({ child, selected, onPress }: { child: ChildRead; selected: boolean; onPress: () => void }) {
  const people = useQuery({
    queryKey: keys.people(child.id),
    queryFn: ({ signal }) => listPeople(child.id, signal),
  });
  const age = ageLabel(child.age, child.birth_date);
  const count = people.data?.people.length;
  const possessive = circlePossessive(child.pronouns, child.name);
  const peopleBit = typeof count === 'number' ? `${count} ${count === 1 ? 'person' : 'people'} in ${possessive} circle` : '';
  const detail = [age, peopleBit].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={detail ? `${child.name}. ${detail}` : child.name}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 72,
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: parent.color.border,
        backgroundColor: pressed ? parent.color.surface2 : 'transparent',
      })}>
      <Avatar uri={mediaUrl(child.avatar_url)} name={child.name} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>{child.name}</Text>
        {detail ? <Text variant="t2">{detail}</Text> : null}
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 1.5,
          borderColor: selected ? parent.color.ink : parent.color.border2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: parent.color.ink }} /> : null}
      </View>
    </Pressable>
  );
}
