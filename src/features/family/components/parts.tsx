import { Image, type ImageSource } from 'expo-image';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { SeeArt } from '@/features/family/lib/format';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

export const art = {
  family: require('../../../../assets/optimized/ico-family.webp'),
  hold: require('../../../../assets/optimized/family/holdhands.webp'),
  speech: require('../../../../assets/optimized/day/speech.webp'),
  school: require('../../../../assets/optimized/family/school.webp'),
  calendar: require('../../../../assets/optimized/day/calendar.webp'),
  sticker: require('../../../../assets/optimized/add/sticker.webp'),
  note: require('../../../../assets/optimized/add/note.webp'),
  passport: require('../../../../assets/optimized/care/passport.webp'),
  folder: require('../../../../assets/optimized/ico-folder.webp'),
  bell: require('../../../../assets/optimized/family/bell.webp'),
  link: require('../../../../assets/optimized/family/link.webp'),
  mail: require('../../../../assets/optimized/ico-mail.webp'),
  day: require('../../../../assets/optimized/family/day.webp'),
  lessons: require('../../../../assets/optimized/family/lessons.webp'),
  wins: require('../../../../assets/optimized/add/sticker.webp'),
} as const;

export function Art({ source, size }: { source: ImageSource; size: number }) {
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" />;
}

export function RolePill({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View
      style={{
        height: 24,
        paddingHorizontal: 9,
        borderRadius: 999,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ ...geist('600'), fontSize: 12, lineHeight: 16, color: fg }}>{label}</Text>
    </View>
  );
}

export function Radio({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: on ? 0 : 1.5,
        borderColor: parent.color.border2,
        backgroundColor: on ? parent.color.accent : '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {on ? <Icon name="tick" size={12} color="#FFFFFF" /> : null}
    </View>
  );
}

export function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={6}
      style={{
        width: 51,
        height: 31,
        borderRadius: 16,
        backgroundColor: on ? '#2A6F4D' : '#E4DED2',
      }}>
      <View
        style={{
          position: 'absolute',
          top: 2,
          left: on ? 22 : 2,
          width: 27,
          height: 27,
          borderRadius: 14,
          backgroundColor: '#FFFFFF',
          ...shadow('e1'),
        }}
      />
    </Pressable>
  );
}

export function CodeBoxes({ code }: { code: string }) {
  const clean = code.replace(/\s/g, '');
  const mid = Math.ceil(clean.length / 2);
  const groups = [clean.slice(0, mid).split(''), clean.slice(mid).split('')];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10 }}>
      {groups.map((group, groupIndex) => (
        <View key={groupIndex} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          {groupIndex === 1 ? <View style={{ width: 2 }} /> : null}
          {group.map((char, index) => (
            <View
              key={`${groupIndex}-${index}`}
              style={{
                width: 34,
                height: 46,
                maxWidth: 34,
                borderRadius: 12,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border2,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('600'), fontSize: 22, lineHeight: 26, color: parent.color.ink }}>{char}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function SeeChip({ label, artKey }: { label: string; artKey: SeeArt }) {
  return (
    <View
      style={{
        height: 36,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: parent.color.border2,
        backgroundColor: parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingRight: 13,
        paddingLeft: 4,
      }}>
      <Art source={art[artKey === 'notes' ? 'note' : artKey]} size={26} />
      <Text style={{ ...geist('500'), fontSize: 13.5, lineHeight: 18, color: parent.color.ink }}>{label}</Text>
    </View>
  );
}

export function CopyLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name="copy" size={16} color={parent.color.ink} />
      <Text style={{ ...geist('600'), fontSize: 14, lineHeight: 18, color: parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}
