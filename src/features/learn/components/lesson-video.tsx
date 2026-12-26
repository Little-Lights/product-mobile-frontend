import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui/icon';
import { LearnFade } from '@/features/learn/components/motion';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const STAGE_ID = 'lesson-video-stage';

type FsNode = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  webkitRequestFullScreen?: () => Promise<void> | void;
};

type FsVideo = HTMLVideoElement & {
  webkitEnterFullScreen?: () => void;
  webkitExitFullScreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

function FullscreenMark({ exit }: { exit: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 256 256">
      <Path
        fill="#FFFFFF"
        d={
          exit
            ? 'M160,48V96a8,8,0,0,0,16,0V56h40a8,8,0,0,0,0-16H168A8,8,0,0,0,160,48ZM88,208V160a8,8,0,0,0-16,0v48a8,8,0,0,0,8,8h48a8,8,0,0,0,0-16H88Zm120-48a8,8,0,0,0-8,8v40H160a8,8,0,0,0,0,16h48a8,8,0,0,0,8-8V168A8,8,0,0,0,208,160ZM96,48H48a8,8,0,0,0-8,8V96a8,8,0,0,0,16,0V56H96a8,8,0,0,0,0-16Z'
            : 'M216,48V96a8,8,0,0,1-16,0V56H160a8,8,0,0,1,0-16h48A8,8,0,0,1,216,48ZM96,200H56V160a8,8,0,0,0-16,0v48a8,8,0,0,0,8,8H96a8,8,0,0,0,0-16Zm112-40a8,8,0,0,0-8,8v40H160a8,8,0,0,0,0,16h48a8,8,0,0,0,8-8V168A8,8,0,0,0,208,160ZM96,40H48a8,8,0,0,0-8,8V96a8,8,0,0,0,16,0V56H96a8,8,0,0,0,0-16Z'
        }
      />
    </Svg>
  );
}

function SkipMark({ back }: { back: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 256 256">
      <Path
        fill="#FFFFFF"
        d={
          back
            ? 'M232,72V184a8,8,0,0,1-16,0V72a8,8,0,0,1,16,0ZM53.66,122.34a8,8,0,0,0,0,11.32l72,72a8,8,0,0,0,11.32-11.32L70.63,128l66.35-66.34A8,8,0,0,0,125.66,50.34Z'
            : 'M24,72V184a8,8,0,0,0,16,0V72a8,8,0,0,0-16,0Zm178.34,50.34-72-72a8,8,0,0,0-11.32,11.32L185.37,128l-66.35,66.34a8,8,0,0,0,11.32,11.32l72-72a8,8,0,0,0,0-11.32Z'
        }
      />
    </Svg>
  );
}

function MuteMark({ muted }: { muted: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 256 256">
      <Path
        fill="#FFFFFF"
        d={
          muted
            ? 'M213.92,210.62a8,8,0,1,1-11.84,10.76L160,175.09V224a8,8,0,0,1-12.91,6.31L85.25,184H40a16,16,0,0,1-16-16V88A16,16,0,0,1,40,72H68.55L42.08,42.38A8,8,0,1,1,53.92,31.62ZM155.51,24.81a8,8,0,0,0-8.42.88L109.3,56.94,160,112.7V32A8,8,0,0,0,155.51,24.81ZM200,128a40,40,0,0,0-17.8-33.32,8,8,0,1,0-8.88,13.31A24,24,0,0,1,184,128a23.7,23.7,0,0,1-2.4,10.47l11.7,12.87A39.8,39.8,0,0,0,200,128Zm32,0a72,72,0,0,0-32.13-60.07,8,8,0,1,0-8.87,13.31A56,56,0,0,1,216,128a55.4,55.4,0,0,1-8.45,29.54l11.52,12.67A71.7,71.7,0,0,0,232,128Z'
            : 'M160,32V224a8,8,0,0,1-12.91,6.31L85.25,184H40a16,16,0,0,1-16-16V88A16,16,0,0,1,40,72H85.25L147.09,25.69A8,8,0,0,1,160,32Zm32,96a40,40,0,0,0-17.8-33.32,8,8,0,1,0-8.88,13.31A24,24,0,0,1,176,128a23.7,23.7,0,0,1-10.68,19.81,8,8,0,1,0,8.88,13.31A40,40,0,0,0,192,128Zm40,0a72,72,0,0,0-32.13-60.07,8,8,0,1,0-8.87,13.31A56,56,0,0,1,216,128a55.4,55.4,0,0,1-25,46.76,8,8,0,1,0,8.87,13.31A72,72,0,0,0,232,128Z'
        }
      />
    </Svg>
  );
}

function applyMuted(target: { muted: boolean }, muted: boolean) {
  target.muted = muted;
}

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function asElement(node: unknown): HTMLElement | null {
  if (!node || typeof node !== 'object') return null;
  if (typeof HTMLElement !== 'undefined' && node instanceof HTMLElement) return node;
  const host = node as { getNode?: () => unknown; _nativeNode?: unknown };
  const inner = host.getNode?.() ?? host._nativeNode;
  if (typeof HTMLElement !== 'undefined' && inner instanceof HTMLElement) return inner;
  return null;
}

function webStage(): FsNode | null {
  if (typeof document === 'undefined') return null;
  return document.getElementById(STAGE_ID) as FsNode | null;
}

function webVideo(): FsVideo | null {
  return webStage()?.querySelector('video') ?? null;
}

function webIsFullscreen() {
  if (typeof document === 'undefined') return false;
  const video = webVideo();
  return Boolean(
    document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement ||
      video?.webkitDisplayingFullscreen,
  );
}

async function requestNodeFullscreen(node: FsNode) {
  if (node.requestFullscreen) {
    await node.requestFullscreen();
    return;
  }
  if (node.webkitRequestFullscreen) {
    await node.webkitRequestFullscreen();
    return;
  }
  if (node.webkitRequestFullScreen) {
    await node.webkitRequestFullScreen();
    return;
  }
  throw new Error('fullscreen unavailable');
}

async function exitWebFullscreen() {
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
    webkitCancelFullScreen?: () => Promise<void> | void;
  };
  if (document.fullscreenElement && document.exitFullscreen) {
    await document.exitFullscreen();
    return;
  }
  if (doc.webkitExitFullscreen) {
    await doc.webkitExitFullscreen();
    return;
  }
  if (doc.webkitCancelFullScreen) {
    await doc.webkitCancelFullScreen();
    return;
  }
  webVideo()?.webkitExitFullScreen?.();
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
    ready.muted = false;
    if (autoPlay) ready.play();
  });
  const videoRef = useRef<{
    enterFullscreen: () => Promise<void>;
    exitFullscreen: () => Promise<void>;
  } | null>(null);
  const stageRef = useRef<unknown>(null);
  const loaded = useRef(uri);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [barWidth, setBarWidth] = useState(0);
  const [showBar, setShowBar] = useState(true);
  const [started, setStarted] = useState(autoPlay);
  const [ended, setEnded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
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

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const sync = () => setFullscreen(webIsFullscreen());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    const video = webVideo();
    video?.addEventListener('webkitbeginfullscreen', sync);
    video?.addEventListener('webkitendfullscreen', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      video?.removeEventListener('webkitbeginfullscreen', sync);
      video?.removeEventListener('webkitendfullscreen', sync);
    };
  }, [started]);

  function armHide() {
    if (hide.current) clearTimeout(hide.current);
    if (!controls) return;
    hide.current = setTimeout(() => setShowBar(false), 2800);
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

  function skip(seconds: number) {
    if (failed || duration <= 0) return;
    const next = Math.max(0, Math.min(duration, current + seconds));
    player.seekBy(next - current);
    setEnded(false);
    setShowBar(true);
    if (isPlaying) armHide();
  }

  function toggleMute() {
    const next = !muted;
    applyMuted(player, next);
    setMuted(next);
    setShowBar(true);
    if (isPlaying) armHide();
  }

  async function toggleFullscreen() {
    setShowBar(true);
    try {
      if (fullscreen) {
        if (Platform.OS === 'web') await exitWebFullscreen();
        else await videoRef.current?.exitFullscreen();
        setFullscreen(false);
        return;
      }
      if (Platform.OS === 'web') {
        const stage = webStage() ?? (asElement(stageRef.current) as FsNode | null);
        if (stage) {
          try {
            await requestNodeFullscreen(stage);
            setFullscreen(true);
            return;
          } catch {
            // iPhone Safari often only allows fullscreen on the video element itself.
          }
        }
        const video = webVideo();
        if (video?.requestFullscreen) {
          await video.requestFullscreen();
          setFullscreen(true);
          return;
        }
        if (video?.webkitEnterFullScreen) {
          video.webkitEnterFullScreen();
          setFullscreen(true);
          return;
        }
      }
      await videoRef.current?.enterFullscreen();
      setFullscreen(true);
    } catch {
      try {
        if (fullscreen) await videoRef.current?.exitFullscreen();
        else await videoRef.current?.enterFullscreen();
        setFullscreen(!fullscreen);
      } catch {
        setFullscreen(false);
      }
    }
  }

  return (
    <View
      nativeID={STAGE_ID}
      ref={(node) => {
        stageRef.current = node;
      }}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: '#1B1815', overflow: 'hidden' },
        fullscreen && Platform.OS === 'web' ? styles.webFullscreen : null,
      ]}>
      <VideoView
        ref={videoRef as never}
        player={player}
        style={styles.video}
        contentFit={fullscreen ? 'contain' : fit}
        nativeControls={false}
        playsInline
        fullscreenOptions={{ enable: true }}
        onFullscreenEnter={() => setFullscreen(true)}
        onFullscreenExit={() => setFullscreen(false)}
        surfaceType="textureView"
      />
      {poster ? (
        <LearnFade show={!started} pointerEvents="none" style={StyleSheet.absoluteFill}>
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
      <LearnFade show={!isPlaying && !loading && !failed} pointerEvents="box-none" style={styles.center}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play video"
          onPress={toggle}
          style={styles.playDisc}>
          <Icon name="play-filled" size={22} color={parent.color.ink} />
        </Pressable>
      </LearnFade>
      {failed ? (
        <View pointerEvents="none" style={styles.center}>
          <Text style={styles.error}>This video didn't load.</Text>
        </View>
      ) : null}
      {controls ? (
        <LearnFade show={showBar || !isPlaying || fullscreen} style={[styles.barWrap, { bottom: fullscreen ? 20 : controlsBottom }]}>
          <View style={styles.bar}>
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
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                onPress={toggle}
                style={styles.iconHit}>
                <Icon name={isPlaying ? 'pause-filled' : 'play-filled'} size={18} color="#FFFFFF" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Skip back 10 seconds"
                onPress={() => skip(-10)}
                style={styles.iconHit}>
                <SkipMark back />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Skip forward 10 seconds"
                onPress={() => skip(10)}
                style={styles.iconHit}>
                <SkipMark back={false} />
              </Pressable>
              <Text style={styles.time}>{`${clock(current)} / ${clock(duration)}`}</Text>
              <View style={styles.spacer} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={muted ? 'Unmute' : 'Mute'}
                onPress={toggleMute}
                style={styles.iconHit}>
                <MuteMark muted={muted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={fullscreen ? 'Exit full screen' : 'Full screen'}
                onPress={() => void toggleFullscreen()}
                style={styles.iconHit}>
                <FullscreenMark exit={fullscreen} />
              </Pressable>
            </View>
          </View>
        </LearnFade>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  video: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  webFullscreen: {
    position: 'fixed' as 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    zIndex: 9999,
  },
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
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 6,
    backgroundColor: 'rgba(27,24,21,0.82)',
    gap: 2,
  },
  row: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconHit: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
  trackHit: {
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  time: {
    ...geist('600'),
    fontSize: 12,
    color: '#FFFFFF',
    marginLeft: 4,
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
