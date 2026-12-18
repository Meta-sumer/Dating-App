import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { BadgeCheck, MapPin, Orbit, Sparkles } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Txt } from '@/components/ui/text';
import { resolveMediaUrl } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { DiscoveryMode } from '@/types/api';

export interface HeroCardProps {
  photoUrl?: string;
  displayName: string;
  age: number;
  distanceKm?: number | null;
  /** Rendered under the name — the design's one-line "vibe" strapline. */
  strapline?: string | null;
  likedYou?: boolean;
  /** Earned from real reply latency, not a placeholder. */
  repliesFast?: boolean;
  /** A moderator has confirmed the photos are of this person. */
  isVerified?: boolean;
  /** 0..100 from the compatibility service; null when there is nothing to score. */
  matchScore?: number | null;
  mode?: DiscoveryMode;
}

/**
 * The hero profile card (Figma 1052:4778): 24-radius photo, a light pill top-left,
 * and the name over a bottom gradient.
 *
 * The pill shows the real compatibility score when the server could compute one,
 * and falls back to distance when it could not — a thin profile should say
 * something true rather than an invented percentage. The design's "Replies fast"
 * badge is real now — it comes from measured reply latency — and "Liked you"
 * takes the slot when both apply, being the more specific of the two.
 */
export function HeroCard({
  photoUrl,
  displayName,
  age,
  distanceKm,
  strapline,
  likedYou = false,
  repliesFast = false,
  isVerified = false,
  matchScore = null,
  mode = 'TERRA',
}: HeroCardProps) {
  return (
    <View className="h-[512px] w-full overflow-hidden rounded-[24px] bg-ink-200">
      {photoUrl ? (
        <Image
          source={{ uri: resolveMediaUrl(photoUrl) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Txt variant="caption">No photo</Txt>
        </View>
      )}

      {/* Matches the design's stop positions: transparent until ~68%, then to 60% black. */}
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']}
        locations={[0.675, 1]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '100%' }}
        pointerEvents="none"
      />

      {matchScore !== null ? (
        <View className="absolute left-5 top-5 flex-row items-center gap-2 rounded-[20px] bg-ink-50 px-3 py-2">
          {mode === 'COSMIC' ? (
            <Orbit size={16} color={sampled.textPrimary} />
          ) : (
            <Sparkles size={16} color={sampled.textPrimary} />
          )}
          <Text className="font-body-medium text-xs text-ink-900">{matchScore}% Match</Text>
        </View>
      ) : distanceKm !== null && distanceKm !== undefined ? (
        <View className="absolute left-5 top-5 flex-row items-center gap-2 rounded-[20px] bg-ink-50 px-3 py-2">
          <MapPin size={16} color={sampled.textPrimary} />
          <Text className="font-body-medium text-xs text-ink-900">
            {distanceKm < 1 ? 'Less than 1 km away' : `${Math.round(distanceKm)} km away`}
          </Text>
        </View>
      ) : null}

      <View className="absolute bottom-5 left-4 right-4 gap-1">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-1.5">
            <Text numberOfLines={1} className="font-body-medium text-2xl text-ink-50">
              {displayName}, {age}
            </Text>
            {isVerified ? (
              <BadgeCheck size={20} color={sampled.canvas} accessibilityLabel="Verified profile" />
            ) : null}
          </View>

          {/* "Liked you" wins the slot when both apply: it is about this pair,
              while "Replies fast" is a general trait and keeps until next time. */}
          {likedYou || repliesFast ? (
            <View className="flex-row items-center justify-center gap-1 rounded-[20px] bg-ink-300/10 p-2">
              <View className="h-1 w-1 rounded-full bg-ink-50" />
              <Text className="font-sans text-2xs text-ink-50">
                {likedYou ? 'Liked you' : 'Replies fast'}
              </Text>
            </View>
          ) : null}
        </View>

        {strapline ? (
          <Text className="font-sans text-xs text-ink-200" numberOfLines={1}>
            {strapline}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
