import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { resolveMediaUrl } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { MediaKind } from '@/types/api';

export interface TileMedia {
  id: string;
  url: string;
  kind: MediaKind;
  thumbnailUrl: string | null;
}

/**
 * One tile in the mosaic — a still, or a clip that starts on its thumbnail and
 * plays when tapped.
 *
 * Nothing autoplays. A grid of profiles that all start moving at once is both
 * unreadable and expensive on a metered connection, so a video costs one tap.
 */
export function MediaTile({
  media,
  height,
  radius = 16,
}: {
  media: TileMedia;
  height: number;
  radius?: number;
}) {
  if (media.kind !== 'VIDEO') {
    return (
      <Image
        source={{ uri: resolveMediaUrl(media.url) }}
        style={{ flex: 1, height, borderRadius: radius }}
        contentFit="cover"
        transition={200}
      />
    );
  }

  return <VideoTile media={media} height={height} radius={radius} />;
}

function VideoTile({
  media,
  height,
  radius,
}: {
  media: TileMedia;
  height: number;
  radius: number;
}) {
  const [playing, setPlaying] = useState(false);

  // The player is created once per tile and loops, because a profile clip is a
  // few seconds long and stopping dead on the last frame reads as a failure.
  const player = useVideoPlayer(resolveMediaUrl(media.url), (p) => {
    p.loop = true;
    // Profile videos are watched in a feed, often in public. Sound is the
    // caller's decision, and no screen currently offers that control.
    p.muted = true;
  });

  // Until the first tap this is a still, so it costs no decoding at all.
  if (!playing) {
    const poster = media.thumbnailUrl ?? media.url;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Play video"
        onPress={() => {
          setPlaying(true);
          player.play();
        }}
        style={{ flex: 1, height, borderRadius: radius, overflow: 'hidden' }}
      >
        <Image
          source={{ uri: resolveMediaUrl(poster) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={200}
        />
        <View className="absolute inset-0 items-center justify-center">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-900/55">
            <Play size={18} color={sampled.canvas} fill={sampled.canvas} />
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Pause video"
      onPress={() => {
        player.pause();
        setPlaying(false);
      }}
      style={{ flex: 1, height, borderRadius: radius, overflow: 'hidden' }}
    >
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
        fullscreenOptions={{ enable: false }}
      />
    </Pressable>
  );
}
