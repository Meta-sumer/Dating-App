import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Txt } from '@/components/ui/text';
import { useDeletePhoto, useMyProfile, useUploadPhoto } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

const MAX_PHOTOS = 9;

export default function PhotosScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const upload = useUploadPhoto();
  const remove = useDeletePhoto();

  const [error, setError] = useState<string>();

  const photos = profile?.photos ?? [];
  const canAdd = photos.length < MAX_PHOTOS;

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

  return (
    <OnboardingStep
      step={6}
      title="Add your photos"
      subtitle="At least one is required. The first is your main photo."
      ctaLabel="Continue"
      canContinue={photos.length > 0}
      loading={upload.isPending}
      onContinue={() => router.push('/(onboarding)/lifestyle')}
      error={error}
    >
      <View className="flex-row flex-wrap gap-3">
        {photos.map((photo) => (
          <View key={photo.id} className="relative w-[30%]">
            <Image
              source={{ uri: photo.url }}
              style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10 }}
              contentFit="cover"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              onPress={() => remove.mutate(photo.id)}
              className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full bg-primary-600"
            >
              <X color={sampled.canvas} size={16} />
            </Pressable>
            {photo.position === 0 ? (
              <View className="absolute bottom-1 left-1 rounded-sm bg-primary-600 px-1.5 py-0.5">
                <Txt variant="caption" className="text-ink-50">
                  Main
                </Txt>
              </View>
            ) : null}
          </View>
        ))}

        {canAdd ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            onPress={pickAndUpload}
            disabled={upload.isPending}
            className={`w-[30%] items-center justify-center rounded-md border border-dashed border-ink-300 ${
              upload.isPending ? 'opacity-50' : ''
            }`}
            style={{ aspectRatio: 3 / 4 }}
          >
            <Plus color={sampled.textMuted} size={28} />
          </Pressable>
        ) : null}
      </View>
    </OnboardingStep>
  );
}
