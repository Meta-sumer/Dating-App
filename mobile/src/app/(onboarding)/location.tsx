import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { OnboardingStep } from '@/components/onboarding/step';
import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { useMyProfile, usePatchProfile, useUpdateLocation } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/**
 * Location capture. Without coordinates the deck cannot filter by distance and the
 * compatibility scorer drops its proximity facet entirely — so a profile with no
 * location scores against far less than it should.
 *
 * The city name alone is not enough: `PUT /profiles/me/location` needs real
 * latitude/longitude, and only the device can supply those.
 */
export default function LocationScreen() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const updateLocation = useUpdateLocation();
  const patchProfile = usePatchProfile();

  const [city, setCity] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    profile?.latitude !== null && profile?.latitude !== undefined && profile?.longitude !== null
      ? { latitude: profile.latitude, longitude: profile.longitude! }
      : null,
  );
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string>();

  async function useMyLocation() {
    setError(undefined);
    setLocating(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission denied. You can still continue and set it later.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      // Reverse geocoding is best-effort — a missing city is not worth blocking on.
      try {
        const [place] = await Location.reverseGeocodeAsync(position.coords);
        if (place?.city) setCity(place.city);
      } catch {
        /* ignore */
      }
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setLocating(false);
    }
  }

  async function onContinue() {
    setError(undefined);
    try {
      if (coords) {
        await updateLocation.mutateAsync({
          ...coords,
          ...(city.trim() ? { city: city.trim() } : {}),
        });
      } else if (city.trim()) {
        // No coordinates, but a typed city still belongs on the profile — it shows
        // on the card even though it cannot drive distance.
        await patchProfile.mutateAsync({ city: city.trim() });
      }
      router.push('/(onboarding)/photos');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <OnboardingStep
      step={5}
      title="Where are you?"
      subtitle="Used to show you people nearby — never shown as an exact position"
      canContinue
      loading={updateLocation.isPending || patchProfile.isPending}
      onContinue={onContinue}
      error={error}
    >
      <View className="gap-4">
        <Button
          title={coords ? 'Location set ✓' : 'Use my current location'}
          variant={coords ? 'secondary' : 'primary'}
          loading={locating}
          onPress={() => void useMyLocation()}
        />

        <View className="w-full flex-row items-center gap-2 rounded-md border border-ink-300 px-5 py-3">
          <MapPin size={20} color={sampled.textMuted} />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="City"
            placeholderTextColor={sampled.border}
            maxLength={80}
            className="flex-1 font-sans text-sm text-ink-900"
          />
        </View>

        {coords ? (
          <Text className="font-sans text-2xs text-ink-500">
            {coords.latitude.toFixed(3)}, {coords.longitude.toFixed(3)}
          </Text>
        ) : (
          <Txt variant="caption">
            You can skip this, but you won&apos;t see distances or be matched on how close you are.
          </Txt>
        )}
      </View>
    </OnboardingStep>
  );
}
