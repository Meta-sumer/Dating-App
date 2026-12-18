import { Image } from 'expo-image';
import { Leaf, Lock } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { useDailyBatch } from '@/features/discovery/hooks';
import { resolveMediaUrl } from '@/lib/api';
import { colors } from '@/theme/tokens';

/** How many picks the card teases before "View all". */
const PREVIEW = 2;

/**
 * The dark "Your Daily 10" card at the top of Home.
 *
 * Renders nothing at all when there is no batch yet, rather than showing an
 * empty shell — the deck below is the screen's real content and should not be
 * pushed down by a card with nothing in it.
 *
 * Locked picks are teased by their score alone. The server sends no name, photo
 * or id for them, so there is nothing here to hide: the tile shows a lock.
 */
export function DailyPreview({ onOpen }: { onOpen: () => void }) {
  const { data: batch } = useDailyBatch();

  const picks = batch?.picks.slice(0, PREVIEW) ?? [];
  if (picks.length === 0) return null;

  return (
    <View
      className="mb-3 gap-3 rounded-[20px] p-4"
      style={{ backgroundColor: colors.cosmic.canvas }}
    >
      <View className="flex-row items-center justify-between">
        <View>
          <Text
            className="font-body-semibold text-base"
            style={{ color: colors.cosmic.textPrimary }}
          >
            Your Daily 10
          </Text>
          <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
            Curated for you today
          </Text>
        </View>

        <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={8}>
          <Text
            className="font-body-medium text-xs underline"
            style={{ color: colors.cosmic.textPrimary }}
          >
            View all
          </Text>
        </Pressable>
      </View>

      <View className="flex-row gap-2">
        {picks.map((pick) => {
          const photo = pick.locked ? undefined : pick.card.photos[0]?.url;
          const score = pick.locked ? pick.matchScore : pick.card.matchScore;

          return (
            <Pressable
              key={pick.position}
              accessibilityRole="button"
              accessibilityLabel={pick.locked ? 'Locked daily pick' : pick.card.displayName}
              onPress={onOpen}
              className="flex-1 overflow-hidden rounded-xl"
              style={{ aspectRatio: 1, backgroundColor: colors.cosmic.raised }}
            >
              {photo ? (
                <Image
                  source={{ uri: resolveMediaUrl(photo) }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                />
              ) : null}

              {score !== null ? (
                <View className="absolute left-1.5 top-1.5 flex-row items-center gap-1 rounded-md bg-primary-900/70 px-1.5 py-0.5">
                  <Leaf size={9} color={colors.cosmic.textPrimary} />
                  <Text
                    className="font-body-medium text-2xs"
                    style={{ color: colors.cosmic.textPrimary }}
                  >
                    {score}%
                  </Text>
                </View>
              ) : null}

              {pick.locked ? (
                <View className="absolute inset-0 items-center justify-center">
                  <Lock size={16} color={colors.cosmic.textMuted} />
                </View>
              ) : (
                <View className="absolute bottom-0 left-0 right-0 bg-primary-900/50 px-2 py-1">
                  <Text
                    className="font-sans text-2xs"
                    numberOfLines={1}
                    style={{ color: colors.cosmic.textPrimary }}
                  >
                    {pick.card.displayName}, {pick.card.age}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
