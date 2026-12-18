import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ChevronRight, ImagePlus, Pencil, Settings, Sparkles, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { ZodiacChips } from '@/components/profile/zodiac-chips';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-context';
import { completeness } from '@/features/profile/completeness';
import { useKarma } from '@/features/engagement/hooks';
import {
  useDeletePhoto,
  useMyProfile,
  useReorderPhotos,
  useUploadPhoto,
} from '@/features/profile/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { MyProfile } from '@/types/api';

const MAX_PHOTOS = 9;

export default function ProfileScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { data: profile } = useMyProfile();
  const { data: karma } = useKarma();
  const upload = useUploadPhoto();
  const remove = useDeletePhoto();
  const reorder = useReorderPhotos();

  const [error, setError] = useState<string>();
  const [swapFrom, setSwapFrom] = useState<string | null>(null);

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

  const photos = profile?.photos ?? [];

  /**
   * First tap picks a photo up, second tap swaps the two. The server needs the
   * complete set in its new order, so the whole list is sent every time.
   */
  function onPhotoPress(photoId: string) {
    if (!swapFrom) {
      setSwapFrom(photoId);
      return;
    }
    if (swapFrom === photoId) {
      setSwapFrom(null);
      return;
    }

    const ids = photos.map((p) => p.id);
    const a = ids.indexOf(swapFrom);
    const b = ids.indexOf(photoId);
    if (a === -1 || b === -1) {
      setSwapFrom(null);
      return;
    }

    [ids[a], ids[b]] = [ids[b], ids[a]];
    setSwapFrom(null);
    setError(undefined);
    reorder.mutate(ids, { onError: (err) => setError(toApiError(err).message) });
  }

  return (
    <Screen scroll edges={['top']} contentClassName="gap-5">
      <View className="flex-row items-center justify-between pt-2">
        <Txt variant="title" className="text-2xl">
          Profile
        </Txt>

        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Karma"
            onPress={() => router.push('/karma')}
            className="flex-row items-center gap-1.5 rounded-full border border-ink-300 px-3 py-2"
          >
            <Sparkles size={14} color={sampled.textPrimary} />
            <Text className="font-body-medium text-xs text-ink-900">{karma?.balance ?? 0}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            className="h-10 w-10 items-center justify-center rounded-xl border border-ink-300"
          >
            <Settings size={20} color={sampled.textPrimary} />
          </Pressable>
        </View>
      </View>

      <View className="items-center gap-3">
        <View>
          <View className="h-[104px] w-[104px] items-center justify-center rounded-full border border-ink-300 p-1">
            {photos[0] ? (
              <Image
                source={{ uri: resolveMediaUrl(photos[0].url) }}
                style={{ width: '100%', height: '100%', borderRadius: 999 }}
                contentFit="cover"
              />
            ) : (
              <View className="h-full w-full rounded-full bg-ink-200" />
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push('/(onboarding)/name')}
            className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border-2 border-ink-50 bg-primary-600"
          >
            <Pencil size={14} color={sampled.canvas} />
          </Pressable>
        </View>

        {/* The percentage is a button: the design shows the same pill opening a
            checklist of what is still missing (Figma 1052:6845). */}
        {profile ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/complete-profile')}
            className="rounded-full bg-primary-600 px-4 py-2 active:opacity-80"
          >
            <Text className="font-body-medium text-xs text-ink-50">
              Complete profile • {completeness(profile)}%
            </Text>
          </Pressable>
        ) : null}

        <Text className="font-body-semibold text-xl text-ink-900">
          {profile ? `${profile.displayName}, ${profile.age}` : 'Your profile'}
        </Text>

        {profile && !profile.isComplete ? (
          <Txt variant="caption" className="text-center text-danger">
            Add at least one photo to appear in discovery
          </Txt>
        ) : null}

        {/* Your own chart, with the hint — this is the one screen where a
            missing birth time is something you can actually go and fix. */}
        {profile ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit birth details"
            onPress={() => router.push('/(onboarding)/birth')}
            className="w-full items-center"
          >
            <ZodiacChips chart={profile.chart} showPrecisionHint />
          </Pressable>
        ) : null}
      </View>

      {/* Reordering is tap-to-swap rather than the design's drag gesture: any
          order is still reachable, and it needs no gesture layer I cannot test on
          a device right now. The endpoint is the same one drag would call. */}
      <View className="flex-row flex-wrap gap-2">
        {photos.map((photo) => {
          const isSwapping = swapFrom === photo.id;

          return (
            <Pressable
              key={photo.id}
              accessibilityRole="button"
              accessibilityLabel={
                swapFrom
                  ? isSwapping
                    ? 'Cancel move'
                    : 'Swap with the selected photo'
                  : 'Move this photo'
              }
              onPress={() => onPhotoPress(photo.id)}
              disabled={reorder.isPending}
              className={`w-[31%] ${isSwapping ? 'opacity-60' : ''}`}
            >
              <Image
                source={{ uri: resolveMediaUrl(photo.url) }}
                style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 16 }}
                contentFit="cover"
              />

              {photo.position === 0 ? (
                <View className="absolute bottom-1.5 left-1.5 rounded-sm bg-primary-600 px-1.5 py-0.5">
                  <Text className="font-body-medium text-2xs text-ink-50">Main</Text>
                </View>
              ) : null}

              {isSwapping ? (
                <View className="absolute inset-0 items-center justify-center rounded-2xl border-2 border-primary-600" />
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => remove.mutate(photo.id)}
                className="absolute right-1.5 top-1.5 h-6 w-6 items-center justify-center rounded-full bg-primary-900/60"
              >
                <X size={14} color={sampled.canvas} />
              </Pressable>
            </Pressable>
          );
        })}

        {photos.length < MAX_PHOTOS ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            onPress={pickAndUpload}
            disabled={upload.isPending}
            className={`w-[31%] items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-300 ${
              upload.isPending ? 'opacity-50' : ''
            }`}
            style={{ aspectRatio: 3 / 4 }}
          >
            <ImagePlus size={22} color={sampled.textMuted} />
            <Text className="font-sans text-2xs text-ink-500">Add photo</Text>
          </Pressable>
        ) : null}
      </View>

      {photos.length > 1 ? (
        <Txt variant="caption">
          {swapFrom
            ? 'Tap another photo to swap it into place'
            : 'Tap a photo, then another, to reorder. The first is your main photo.'}
        </Txt>
      ) : null}

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      <Card
        title="What Matters to you"
        body={profile?.bio ?? 'Tell people what matters to you'}
        onPress={() => router.push('/(onboarding)/prompts')}
      />

      <Card
        title="Lifestyle"
        body="The way you live, connect and express yourself"
        onPress={() => router.push('/profile/lifestyle')}
      />

      <Card
        title="Vedic Vault"
        body="Birth details, emotional patterns and deeper insights"
        onPress={() => router.push('/profile/vedic-vault')}
      />

      <Card
        title="Who you want to meet"
        body={
          profile?.preference
            ? `Ages ${profile.preference.minAge}–${profile.preference.maxAge} · within ${profile.preference.maxDistanceKm} km`
            : 'Set your preferences'
        }
        onPress={() => router.push('/filter')}
      />

      {/* The design's dark Karma card closes the screen. */}
      <View className="gap-3 rounded-2xl bg-primary-600 p-5">
        <Text className="text-center font-body-semibold text-lg text-ink-50">Karma</Text>
        <Text className="text-center font-sans text-xs text-ink-300">
          Unlock deeper insights and premium experiences at your own pace.
        </Text>
        <Button
          title="Unlock Features"
          variant="secondary"
          onPress={() => router.push('/karma')}
        />
      </View>

      <Button title="Sign out" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

/** Bordered card with a chevron, as used down the design's profile screen. */
function Card({ title, body, onPress }: { title: string; body: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="gap-2 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4 active:opacity-70"
    >
      <View className="flex-row items-center justify-between">
        <Text className="font-body-medium text-xl text-ink-900">{title}</Text>
        <ChevronRight size={20} color={sampled.textMuted} />
      </View>
      <Txt variant="body">{body}</Txt>
    </Pressable>
  );
}
