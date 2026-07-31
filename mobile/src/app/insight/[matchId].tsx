import { useLocalSearchParams, useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useInsight } from '@/features/engagement/hooks';
import { useMatches } from '@/features/matches/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { sampled } from '@/theme/tokens';

/**
 * Match Insight (Figma 1052:6087) and its locked variant (1052:6362). The score
 * and every facet come from the compatibility service — nothing here is invented,
 * and facets the server could not compute simply do not appear.
 */
export default function InsightScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { data: profile } = useMyProfile();
  const { data: matches } = useMatches();

  const mode = profile?.preference?.mode ?? 'TERRA';
  const { data, isLoading } = useInsight(matchId, mode);

  const match = matches?.find((m) => m.id === matchId);
  const name = match?.otherUser.displayName ?? 'this match';

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Match Insight
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      {isLoading ? (
        <View className="items-center py-16">
          <ActivityIndicator color={sampled.action} />
        </View>
      ) : data?.locked ? (
        <View className="items-center gap-4 rounded-[24px] border border-ink-300/30 bg-ink-50 p-6">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-ink-300/10">
            <Lock size={20} color={sampled.textPrimary} />
          </View>
          <Txt variant="heading" className="text-center font-body-medium">
            Insight is on paid plans
          </Txt>
          <Txt variant="body" className="text-center">
            See how you and {name} line up on values, lifestyle and proximity.
          </Txt>
          <Button title="See plans" onPress={() => router.push('/subscription')} />
        </View>
      ) : data?.insight ? (
        <>
          <View className="items-center gap-2 rounded-[24px] border border-ink-300/30 bg-ink-50 p-6">
            <Text className="font-body-semibold text-4xl text-ink-900">
              {data.insight.score}%
            </Text>
            <Txt variant="label">
              {data.insight.mode === 'COSMIC' ? 'Cosmic lens' : 'Terra lens'}
            </Txt>
            <Txt variant="caption" className="text-center">
              {/* Confidence is a real output of the scorer, not decoration — a
                  profile with no audit answers or birth time scores lower on it. */}
              Confidence {Math.round(data.insight.confidence * 100)}% · based on what you have both
              filled in
            </Txt>
          </View>

          <View className="gap-3">
            <Txt variant="label">How you line up</Txt>
            {data.insight.facets.map((facet) => (
              <View
                key={facet.key}
                className="gap-2 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-body-medium text-sm text-ink-900">{facet.label}</Text>
                  <Text className="font-body-medium text-sm text-ink-900">{facet.score}%</Text>
                </View>

                <View className="h-1.5 overflow-hidden rounded-full bg-ink-200">
                  <View
                    className="h-full rounded-full bg-primary-600"
                    style={{ width: `${facet.score}%` }}
                  />
                </View>

                <View className="flex-row items-center justify-between">
                  <Txt variant="caption">{facet.detail}</Txt>
                  <Txt variant="caption">{Math.round(facet.weight * 100)}% of score</Txt>
                </View>
              </View>
            ))}
          </View>

          {data.insight.facets.length < 4 ? (
            <Txt variant="caption" className="text-center">
              Some facets are missing because one of you has not answered them yet.
            </Txt>
          ) : null}
        </>
      ) : (
        <View className="items-center gap-2 py-16">
          <Txt variant="body" className="text-center">
            Not enough profile detail to score this match yet.
          </Txt>
        </View>
      )}
    </Screen>
  );
}
