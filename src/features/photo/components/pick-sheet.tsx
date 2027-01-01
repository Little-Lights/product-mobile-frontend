import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export function PhotoPickSheet({
  visible,
  title,
  hint,
  onClose,
  onTake,
  onLibrary,
}: {
  visible: boolean;
  title: string;
  hint?: string;
  onClose: () => void;
  onTake: () => void;
  onLibrary: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text accessibilityRole="header" variant="titleM" style={{ flex: 1, fontSize: 23, lineHeight: 28, letterSpacing: -0.7 }}>
          {title}
        </Text>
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
          marginTop: 14,
          backgroundColor: parent.color.surface,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: parent.color.border,
          overflow: 'hidden',
        }}>
        <PhotoRow
          art={require('../../../../assets/optimized/ico-camera.webp')}
          disc="#E5EEF6"
          title="Take a photo"
          detail="Use the camera"
          onPress={onTake}
        />
        <PhotoRow
          art={require('../../../../assets/optimized/ico-folder.webp')}
          disc="#FCF1D9"
          title="Choose from gallery"
          detail="A photo already on this phone"
          onPress={onLibrary}
          border
        />
      </View>
      {hint ? (
        <Text variant="small" style={{ textAlign: 'center', marginTop: 14 }}>
          {hint}
        </Text>
      ) : null}
    </BottomSheet>
  );
}

function PhotoRow({
  art,
  disc,
  title,
  detail,
  onPress,
  border,
}: {
  art: number;
  disc: string;
  title: string;
  detail: string;
  onPress: () => void;
  border?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{
        minHeight: 66,
        paddingVertical: 9,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        borderTopWidth: border ? 1 : 0,
        borderTopColor: parent.color.border,
      }}>
      <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: disc, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={art} style={{ width: 43, height: 43 }} contentFit="contain" />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="t1">{title}</Text>
        <Text variant="t2">{detail}</Text>
      </View>
    </Pressable>
  );
}

export function PhotoFailBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <View
      style={{
        marginTop: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        backgroundColor: '#FBE3DE',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}>
      <Icon name="alert-circle-red" size={18} color="#8E2B1A" />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 18, color: '#8E2B1A' }}>The photo didn't upload. Check your internet.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={onRetry} hitSlop={8}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#8E2B1A' }}>Try again</Text>
      </Pressable>
    </View>
  );
}
