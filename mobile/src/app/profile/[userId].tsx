import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeroCard } from '@/components/profile/hero-card';
import { PhotoMosaic } from '@/components/profile/photo-mosaic';
import { ProfileChips } from '@/components/profile/chips';
import { ZodiacChips } from '@/components/profile/zodiac-chips';
import { Txt } from '@/components/ui/text';
import { usePublicProfile } from '@/features/profile/hooks';
import { ApiRequestError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/**
 * Read-only view of someone else's profile, reached from "See profile" in the
 * chat menu.
 *
 * The server only serves this for people you have matched with or who are in
 * your deck, so an error here is usually a legitimate "not allowed" rather than
 * a failure — it is worded as such instead of offering a retry that will fail
 * again.
 */
export default function PublicProfileScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { data: profile, isLoading, error } = usePublicProfile(userId);

  const denied = error instanceof ApiRequestError && error.status >= 400 && error.status < 500;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>
        <Txt variant="title" className="text-xl">
          {profile?.displayName ?? 'Profile'}
        </Txt>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={sampled.action} />
        </View>
      ) : !profile ? (
        <View className="flex-1 items-center justify-center px-8">
          <Txt variant="body" className="text-center">
            {denied
              ? 'This profile is not available to you.'
              : 'Could not load this profile right now.'}
          </Txt>
        </View>
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" showsVerticalScrollIndicator={false}>
          <HeroCard
            photoUrl={profile.photos[0]?.url}
            displayName={profile.displayName}
            age={profile.age}
            strapline={profile.bio}
          />

          <ProfileChips
            jobTitle={profile.jobTitle}
            city={profile.city}
            heightCm={profile.heightCm}
            school={profile.school}
            educationLevel={profile.educationLevel}
            drinking={profile.drinking}
            smoking={profile.smoking}
            workout={profile.workout}
            kids={profile.kids}
            diet={profile.diet}
            relationshipIntent={profile.relationshipIntent}
            pronouns={profile.pronouns}
            sunSign={profile.sunSign}
          />

          <ZodiacChips chart={profile.chart} />

          {profile.bio ? (
            <View className="gap-1.5">
              <Text className="font-body-semibold text-sm text-ink-900">About</Text>
              <Txt variant="body">{profile.bio}</Txt>
            </View>
          ) : null}

          {profile.prompts.length > 0 ? (
            <View className="gap-2">
              <Text className="font-body-semibold text-sm text-ink-900">Prompts</Text>
              {profile.prompts.map((p) => (
                <View key={p.slug} className="gap-1 rounded-2xl border border-ink-200 p-4">
                  <Txt variant="caption">{p.question}</Txt>
                  <Text className="font-sans text-sm text-ink-900">{p.answer}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {profile.interests.length > 0 ? (
            <View className="gap-2">
              <Text className="font-body-semibold text-sm text-ink-900">Interests</Text>
              <View className="flex-row flex-wrap gap-2">
                {profile.interests.map((i) => (
                  <View key={i.slug} className="rounded-full bg-ink-100 px-3 py-1.5">
                    <Text className="font-sans text-xs text-ink-900">{i.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Photo 0 is already the hero, so the mosaic shows what is left. */}
          <PhotoMosaic photos={profile.photos.slice(1)} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
