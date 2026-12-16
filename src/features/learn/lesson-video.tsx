import { StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

/** Plays a lesson clip inside a sized parent. Texture view so it stays inside rounded cards and scroll views. */
export function LessonVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (ready) => {
    ready.loop = false;
    ready.play();
  });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B1815' }]}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls
        surfaceType="textureView"
      />
    </View>
  );
}
