import { Image, type ImageSource } from 'expo-image';
import * as Linking from 'expo-linking';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/top-bar';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export async function callPhone(phone: string): Promise<void> {
  if (!phone.trim()) return;
  await Linking.openURL(telUrl(phone));
}

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      style={{
        ...geist('600'),
        marginTop: 18,
        marginBottom: 8,
        fontSize: 12,
        letterSpacing: 0.6,
        color: parent.color.ink3,
      }}>
      {children}
    </Text>
  );
}

export function WhiteCard({ children, tint }: { children: ReactNode; tint?: string }) {
  return (
    <View
      style={{
        backgroundColor: tint ?? parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        borderRadius: 18,
        overflow: 'hidden',
      }}>
      {children}
    </View>
  );
}

export function GroupRow({
  title,
  detail,
  last,
  art,
  onPress,
  right,
}: {
  title: string;
  detail?: string;
  last?: boolean;
  art?: ImageSource;
  onPress?: () => void;
  right?: ReactNode;
}) {
  const body = (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}>
      {art ? <Image source={art} style={{ width: 36, height: 36 }} contentFit="contain" /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>{title}</Text>
        {detail ? (
          <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>
      {body}
    </Pressable>
  );
}

export function CallPill({
  label,
  phone,
  filled,
}: {
  label: string;
  phone: string;
  filled?: boolean;
}) {
  if (!phone.trim()) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => void callPhone(phone)}
      style={({ pressed }) => ({
        height: 34,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: filled ? parent.color.success : parent.color.surface,
        borderWidth: filled ? 0 : 1,
        borderColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        opacity: pressed ? 0.85 : 1,
        alignSelf: 'stretch',
        justifyContent: 'center',
      })}>
      <Icon name="phone-call" size={14} color={filled ? parent.color.onPrimary : parent.color.ink} />
      <Text style={{ ...geist('600'), fontSize: 13, color: filled ? parent.color.onPrimary : parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}

export function LighthouseHeader({
  title,
  child,
  left,
  right,
}: {
  title: string;
  child: ChildRead | null;
  left: ReactNode;
  right?: ReactNode;
}) {
  const name = firstWord(child?.name) || 'Child';
  return (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 72, alignItems: 'flex-start' }}>{left}</View>
        <Text
          style={{ ...geist('700'), flex: 1, textAlign: 'center', fontSize: 17, letterSpacing: -0.3, color: parent.color.ink }}
          numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 72, alignItems: 'flex-end' }}>{right ?? <View style={{ width: 44 }} />}</View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
        <Avatar name={name} size={18} />
        <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {name}</Text>
      </View>
    </View>
  );
}

export function HeaderBack({ onPress }: { onPress: () => void }) {
  return <IconButton name="back-chevron-left" label="Back" onPress={onPress} />;
}

export function HeaderPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 34,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
        ...shadow('e1'),
      })}>
      <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <View
      style={{
        marginTop: 8,
        padding: 4,
        borderRadius: 999,
        backgroundColor: parent.color.segTrack,
        flexDirection: 'row',
      }}>
      {tabs.map((tab) => {
        const on = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(tab.key)}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? parent.color.surface : 'transparent',
            }}>
            <Text style={{ ...geist(on ? '600' : '500'), fontSize: 13, color: on ? parent.color.ink : parent.color.ink2 }}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
