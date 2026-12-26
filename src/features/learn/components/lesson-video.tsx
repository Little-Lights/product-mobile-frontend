import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { LearnFade } from '@/features/learn/components/motion';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Lesson clip with custom controls. Texture view keeps it inside rounded cards and scroll views. */
export function LessonVideo({
  uri,
  poster,
  autoPlay = false,
  controls = true,
  loop = false,
  fit = 'contain',
  controlsBottom = 10,
  paused = false,
  onEnded,
}: {
  uri: string;
  poster?: string | null;
  autoPlay?: boolean;
  controls?: boolean;
  loop?: boolean;
  fit?: 'contain' | 'cover' | 'fill';
  controlsBottom?: number;
  paused?: boolean;
  onEnded?: () => void;
}) {
  const player = useVideoPlayer(uri, (ready) => {
    ready.loop = loop;
    ready.timeUpdateEventInterval = 0.25;
    if (autoPlay) ready.play();
  });
  const loaded = useRef(uri);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [barWidth, setBarWidth] = useState(0);
  const [showBar, setShowBar] = useState(true);
  const [started, setStarted] = useState(autoPlay);
  const [ended, setEnded] = useState(false);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const time = useEvent(player, 'timeUpdate', {
    currentTime: player.currentTime,
    bufferedPosition: 0,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
  });
  const source = useEvent(player, 'sourceLoad', {
    duration: player.duration,
    availableVideoTracks: [],
    availableAudioTracks: [],
    availableSubtitleTracks: [],
    videoSource: null,
  });
  const status = useEvent(player, 'statusChange', { status: player.status });
  const duration = source?.duration || player.duration || 0;
  const current = ended && duration > 0 ? duration : (time?.currentTime ?? 0);
  const ratio = duration > 0 ? Math.max(0, Math.min(1, current / duration)) : 0;
  const fill = useSharedValue(ratio);
  const loading = status?.status === 'loading';
  const failed = status?.status === 'error';
  useEffect(() => {
    if (failed) onEnded?.();
  }, [failed, onEnded]);
  useEffect(() => {
    fill.value = withTiming(ratio, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [fill, ratio]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  useEventListener(player, 'playToEnd', () => {
    if (loop) return;
    setEnded(true);
    setShowBar(true);
    onEnded?.();
  });

  useFocusEffect(
    useCallback(() => {
      if (autoPlay && !paused) player.play();
      return () => {
        player.pause();
      };
    }, [autoPlay, paused, player]),
  );

  useEffect(() => {
    return () => {
      player.pause();
      if (hide.current) clearTimeout(hide.current);
    };
  }, [player]);

  useEffect(() => {
    if (loaded.current === uri) return;
    loaded.current = uri;
    let live = true;
    setStarted(autoPlay);
    setEnded(false);
    void player
      .replaceAsync(uri)
      .then(() => {
        if (!live) return;
        if (autoPlay && !paused) player.play();
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [autoPlay, paused, player, uri]);

  useEffect(() => {
    if (paused) {
      player.pause();
      return;
    }
    if (autoPlay && started && !ended) player.play();
  }, [autoPlay, ended, paused, player, started]);

  function armHide() {
    if (hide.current) clearTimeout(hide.current);
    if (!controls) return;
    hide.current = setTimeout(() => setShowBar(false), 2400);
  }

  function startPlayback() {
    setStarted(true);
    setEnded(false);
    if (ended || (duration > 0 && current >= duration - 0.3)) player.replay();
    player.play();
    setShowBar(true);
    armHide();
  }

  function toggle() {
    if (failed) return;
    if (isPlaying) {
      player.pause();
      setShowBar(true);
      return;
    }
    startPlayback();
  }

  function onStagePress() {
    if (failed) return;
    if (isPlaying && controls && !showBar) {
      setShowBar(true);
      armHide();
      return;
    }
    toggle();
  }

  function seek(locationX: number) {
    if (barWidth <= 0 || duration <= 0) return;
    const next = Math.max(0, Math.min(duration, (locationX / barWidth) * duration));
    player.seekBy(next - current);
    setEnded(false);
    setShowBar(true);
    if (isPlaying) armHide();
  }

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B1815' }]}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={fit}
        nativeControls={false}
        playsInline
        surfaceType="textureView"
      />
      {poster ? (
        <LearnFade show={!started} style={StyleSheet.absoluteFill}>
          <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit={fit} accessibilityLabel="Lesson video" />
        </LearnFade>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? (showBar || !controls ? 'Pause video' : 'Show video controls') : 'Play video'}
        onPress={onStagePress}
        style={StyleSheet.absoluteFill}
      />
      {loading && started && !failed ? (
        <View pointerEvents="none" style={styles.center}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
      <LearnFade show={!isPlaying && !loading && !failed} style={styles.center}>
        <View pointerEvents="none" style={styles.playDisc}>
          <Icon name="play-filled" size={22} color={parent.color.ink} />
        </View>
      </LearnFade>
      {failed ? (
        <View pointerEvents="none" style={styles.center}>
          <Text style={styles.error}>This video didn't load.</Text>
        </View>
      ) : null}
      {controls ? (
        <LearnFade show={showBar || !isPlaying} style={[styles.barWrap, { bottom: controlsBottom }]}>
          <Pressable
            onPress={() => {
              setShowBar(true);
              if (isPlaying) armHide();
            }}
            style={styles.bar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={toggle}
              style={styles.iconHit}>
              <Icon name={isPlaying ? 'pause-filled' : 'play-filled'} size={16} color="#FFFFFF" />
            </Pressable>
            <View
              accessibilityRole="adjustable"
              accessibilityLabel="Video progress"
              onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={(event) => seek(event.nativeEvent.locationX)}
              onResponderMove={(event) => seek(event.nativeEvent.locationX)}
              style={styles.trackHit}>
              <View pointerEvents="none" style={styles.track}>
                <Animated.View style={[styles.fill, fillStyle]} />
              </View>
            </View>
            <Text style={styles.time}>{`${clock(current)} / ${clock(duration)}`}</Text>
          </Pressable>
        </LearnFade>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playDisc: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,253,248,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  barWrap: {
    position: 'absolute',
    left: 10,
    right: 10,
  },
  bar: {
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(27,24,21,0.72)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconHit: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackHit: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  time: {
    ...geist('500'),
    fontSize: 11,
    color: '#FFFFFF',
    minWidth: 68,
    textAlign: 'right',
  },
  error: {
    ...geist('600'),
    fontSize: 15,
    color: '#FFFFFF',
    backgroundColor: 'rgba(27,24,21,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
});
