import { useState } from 'react';
import { Image as RNImage, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';

import { Text } from '@/theme/text';
import { geist } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function FitPhoto({
  uri,
  onUse,
  onRetake,
}: {
  uri: string;
  onUse: (croppedUri: string) => void;
  onRetake: () => void;
}) {
  const layout = useLayout();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState({ width: layout.width, height: layout.height });

  const radius = Math.min(150, (Math.min(stage.width, 520) - 48) / 2);
  const centerX = stage.width / 2;
  const centerY = Math.min(stage.height * 0.46, layout.insets.top + 66 + radius + 40);

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(4, Math.max(1, savedScale.value * event.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
    });
  const pan = Gesture.Pan()
    .onUpdate((event) => {
      tx.value = savedX.value + event.translationX;
      ty.value = savedY.value + event.translationY;
    })
    .onEnd(() => {
      savedX.value = tx.value;
      savedY.value = ty.value;
    });
  const gesture = Gesture.Simultaneous(pinch, pan);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  async function savePhoto() {
    if (busy) return;
    setBusy(true);
    try {
      const cropped = await cropWindow(uri, scale.value, tx.value, ty.value, stage.width, stage.height, centerX, centerY, radius);
      onUse(cropped);
    } catch {
      onUse(uri);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View
      style={{ flex: 1, backgroundColor: '#141210' }}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setStage((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, style]}>
          <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        </Animated.View>
      </GestureDetector>
      <Svg pointerEvents="none" width={stage.width} height={stage.height} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <Mask id="cropHole">
            <Rect x={0} y={0} width={stage.width} height={stage.height} fill="#ffffff" />
            <Circle cx={centerX} cy={centerY} r={radius} fill="#000000" />
          </Mask>
        </Defs>
        <Rect x={0} y={0} width={stage.width} height={stage.height} fill="rgba(10,8,6,0.68)" mask="url(#cropHole)" />
        <Circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#FFFFFF" strokeWidth={2} />
      </Svg>
      <Text
        accessibilityRole="header"
        style={{ position: 'absolute', left: 20, right: 20, top: layout.insets.top + 12, textAlign: 'center', color: '#FFFFFF', ...geist('600'), fontSize: 17 }}>
        Move and pinch to fit
      </Text>
      <View
        style={{
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: Math.max(layout.insets.bottom, 16) + 8,
          flexDirection: 'row',
          gap: 12,
          maxWidth: layout.device === 'tablet' ? 480 : undefined,
          alignSelf: 'center',
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retake"
          onPress={onRetake}
          style={{
            flex: 1,
            height: 54,
            borderRadius: 27,
            borderWidth: 1.5,
            borderColor: 'rgba(255,255,255,0.5)',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: '#FFFFFF', ...geist('600'), fontSize: 16.5 }}>Retake</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use photo"
          disabled={busy}
          onPress={() => void savePhoto()}
          style={{
            flex: 1,
            height: 54,
            borderRadius: 27,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: busy ? 0.7 : 1,
          }}>
          <Text style={{ color: '#141210', ...geist('600'), fontSize: 16.5 }}>{busy ? 'One moment' : 'Use photo'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function cropWindow(uri: string, scale: number, tx: number, ty: number, stageW: number, stageH: number, centerX: number, centerY: number, radius: number) {
  return new Promise<string>((resolve, reject) => {
    RNImage.getSize(
      uri,
      (width, height) => {
        const cover = Math.max(stageW / width, stageH / height);
        const unit = cover * scale;
        const shownW = width * unit;
        const shownH = height * unit;
        const left = (stageW - shownW) / 2 + tx;
        const top = (stageH - shownH) / 2 + ty;
        let originX = Math.round((centerX - radius - left) / unit);
        let originY = Math.round((centerY - radius - top) / unit);
        let side = Math.max(1, Math.round((radius * 2) / unit));
        originX = Math.max(0, Math.min(originX, width - 1));
        originY = Math.max(0, Math.min(originY, height - 1));
        side = Math.max(1, Math.min(side, width - originX, height - originY));
        void ImageManipulator.manipulateAsync(uri, [{ crop: { originX, originY, width: side, height: side } }], {
          compress: 0.85,
          format: ImageManipulator.SaveFormat.JPEG,
        })
          .then((result) => resolve(result.uri))
          .catch(reject);
      },
      reject,
    );
  });
}
