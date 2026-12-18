import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ImagePlus, Play, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, type LayoutChangeEvent, Pressable, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Txt } from '@/components/ui/text';
import { useDeletePhoto, useMyProfile, useUploadPhoto, useUploadVideo } from '@/features/profile/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { Photo } from '@/types/api';

const MAX_PHOTOS = 9;

/** Mirrors MAX_VIDEO_MS on the server; the picker trims to it. */
const MAX_VIDEO_SECONDS = 30;

/**
 * The design's mosaic: one large tile, two stacked beside it, three underneath.
 * `MAX_PHOTOS` is higher than this, so anything past the sixth is laid out in
 * plain rows below rather than being hidden — a photo you cannot see is a photo
 * you cannot delete.
 */
const MOSAIC_SLOTS = 6;

const GAP = 10;

export default function PhotosScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const upload = useUploadPhoto();
  const uploadVideo = useUploadVideo();
  const remove = useDeletePhoto();

  const [error, setError] = useState<string>();
  const [gridWidth, setGridWidth] = useState(0);

  const photos = profile?.photos ?? [];
  const canAdd = photos.length < MAX_PHOTOS;
  const busy = upload.isPending || uploadVideo.isPending;

  // Three columns across, so a small tile is a third of the row less the gutters.
  const unit = gridWidth > 0 ? (gridWidth - GAP * 2) / 3 : 0;
  const large = unit * 2 + GAP;

  async function pickAndUpload() {
    setError(undefined);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add pictures to your profile.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      // Dating profiles are portrait; cropping here avoids letterboxing later.
      aspect: [3, 4],
      quality: 0.8,
    });

    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;

    try {
      await upload.mutateAsync({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
      });
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  async function pickAndUploadVideo() {
    setError(undefined);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add a video to your profile.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      // Trimmed at the picker so an over-long clip is never uploaded only to be
      // refused; the server enforces the same ceiling.
      videoMaxDuration: MAX_VIDEO_SECONDS,
      quality: 0.8,
    });

    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;

    try {
      await uploadVideo.mutateAsync({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        durationMs: asset.duration,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
      });
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  /**
   * The grid has no separate "add video" tile, so an empty slot asks which.
   * Skipped on an empty profile: position 0 must be a still, so the server
   * would refuse a video anyway and the choice would be a trap.
   */
  function onAdd() {
    if (photos.length === 0) {
      void pickAndUpload();
      return;
    }

    Alert.alert('Add to your profile', undefined, [
      { text: 'Photo', onPress: () => void pickAndUpload() },
      { text: `Video (up to ${MAX_VIDEO_SECONDS}s)`, onPress: () => void pickAndUploadVideo() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  const slot = (index: number, width: number, height: number) => (
    <Slot
      photo={photos[index]}
      width={width}
      height={height}
      busy={busy}
      canAdd={canAdd}
      onAdd={onAdd}
      onRemove={remove.mutate}
    />
  );

  const overflow = photos.slice(MOSAIC_SLOTS);

  return (
    <OnboardingStep
      step={6}
      title="Add photos and videos"
      subtitle="Show your true self"
      ctaLabel="Continue"
      canContinue={photos.length > 0}
      loading={busy}
      onContinue={() => router.push('/(onboarding)/lifestyle')}
      error={error}
    >
      <View
        onLayout={(e: LayoutChangeEvent) => setGridWidth(e.nativeEvent.layout.width)}
        style={{ gap: GAP }}
      >
        {unit > 0 ? (
          <>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {slot(0, large, large)}
              <View style={{ gap: GAP }}>
                {slot(1, unit, unit)}
                {slot(2, unit, unit)}
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: GAP }}>
              {slot(3, unit, unit)}
              {slot(4, unit, unit)}
              {slot(5, unit, unit)}
            </View>

            {/* Past the designed six — kept reachable so they can be removed. */}
            {overflow.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
                {overflow.map((photo) => (
                  <Slot
                    key={photo.id}
                    photo={photo}
                    width={unit}
                    height={unit}
                    busy={busy}
                    canAdd={canAdd}
                    onAdd={onAdd}
                    onRemove={remove.mutate}
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </OnboardingStep>
  );
}

/** One tile: a photo once there is one, otherwise the design's empty target. */
function Slot({
  photo,
  width,
  height,
  busy,
  canAdd,
  onAdd,
  onRemove,
}: {
  photo?: Photo;
  width: number;
  height: number;
  busy: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  if (!photo) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add photo or video"
        accessibilityState={{ disabled: busy || !canAdd }}
        onPress={onAdd}
        disabled={busy || !canAdd}
        style={{ width, height }}
        className={`items-center justify-center rounded-2xl border border-dashed border-ink-300 ${
          busy || !canAdd ? 'opacity-40' : ''
        }`}
      >
        <ImagePlus size={Math.max(22, Math.round(width * 0.22))} color={sampled.border} />
      </Pressable>
    );
  }

  return (
    <View style={{ width, height }} className="relative">
      <Image
        source={{ uri: resolveMediaUrl(photo.thumbnailUrl ?? photo.url) }}
        style={{ width: '100%', height: '100%', borderRadius: 16 }}
        contentFit="cover"
      />

      {photo.kind === 'VIDEO' ? (
        <View className="absolute inset-0 items-center justify-center">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-900/55">
            <Play size={15} color={sampled.canvas} fill={sampled.canvas} />
          </View>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove"
        onPress={() => onRemove(photo.id)}
        className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full bg-primary-900/60"
      >
        <X color={sampled.canvas} size={15} />
      </Pressable>

      {photo.position === 0 ? (
        <View className="absolute bottom-1.5 left-1.5 rounded-sm bg-primary-600 px-1.5 py-0.5">
          <Txt variant="caption" className="text-ink-50">
            Main
          </Txt>
        </View>
      ) : null}
    </View>
  );
}
