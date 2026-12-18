import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Heart, ShieldCheck, Zap } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DonutLegend, ResilienceDonut, colorForDimension } from '@/components/insight/charts';
import { useInsight } from '@/features/engagement/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { colors } from '@/theme/tokens';

const DIMENSION_ICON: Record<string, typeof Heart> = {
  emotional_safety: Heart,
  stability: ShieldCheck,
  trust: ShieldCheck,
  conflict_response: Zap,
};

/**
 * The Risk & Resilience map in full (design: "See detailed map").
 *
 * Reachable only once the report is unlocked — the server sends no `resilience`
 * otherwise, and this screen says so rather than rendering an empty chart.
 */
export default function ResilienceMapScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { data: profile } = useMyProfile();
  const mode = profile?.preference?.mode ?? 'TERRA';
  const { data, isLoading } = useInsight(matchId, mode);

  const insight = data?.insight ?? null;
  const resilience = insight?.resilience ?? null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.cosmic.canvas }}>
      <View className="flex-row items-center justify-between px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.cosmic.raised }}
        >
          <ChevronLeft size={20} color={colors.cosmic.textPrimary} />
        </Pressable>

        {insight?.score != null ? (
          <View className="rounded-full px-4 py-2" style={{ backgroundColor: colors.cosmic.raised }}>
            <Text className="font-body-medium text-xs" style={{ color: colors.cosmic.textPrimary }}>
              {insight.score}% Match
            </Text>
          </View>
        ) : (
          <View />
        )}

        <View className="h-9 w-9" />
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.cosmic.textPrimary} />
        </View>
      ) : !resilience ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text
            className="text-center font-sans text-sm"
            style={{ color: colors.cosmic.textMuted }}
          >
            Unlock the full compatibility report to see your resilience map.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" showsVerticalScrollIndicator={false}>
          <View className="gap-1">
            <Text className="font-display text-2xl" style={{ color: colors.cosmic.textPrimary }}>
              Risk &amp; Resilience map
            </Text>
            <Text className="font-sans text-sm" style={{ color: colors.cosmic.textMuted }}>
              Understand your strengths and growth areas
            </Text>
          </View>

          <View className="items-center gap-3 py-2">
            <ResilienceDonut
              overall={resilience.overall}
              segments={resilience.dimensions.map((d) => ({ key: d.key, value: d.score }))}
            />
            <DonutLegend
              items={resilience.dimensions.map((d) => ({ key: d.key, label: d.label }))}
            />
            <Text
              className="text-center font-sans text-xs"
              style={{ color: colors.cosmic.textMuted }}
            >
              {resilience.insight}
            </Text>
          </View>

          <View className="gap-3 rounded-[20px] p-4" style={{ backgroundColor: colors.cosmic.surface }}>
            <Text className="font-display text-base" style={{ color: colors.cosmic.textPrimary }}>
              Dimension breakdown
            </Text>

            {resilience.dimensions.map((dimension) => {
              const Icon = DIMENSION_ICON[dimension.key] ?? ShieldCheck;
              return (
                <View key={dimension.key} className="flex-row items-center gap-3">
                  <View
                    className="h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: colors.cosmic.raised }}
                  >
                    <Icon size={15} color={colorForDimension(dimension.key)} />
                  </View>

                  <View className="flex-1">
                    <Text
                      className="font-body-semibold text-sm"
                      style={{ color: colors.cosmic.textPrimary }}
                    >
                      {dimension.label}
                    </Text>
                    <Text
                      className="font-sans text-2xs"
                      style={{ color: colors.cosmic.textMuted }}
                    >
                      {dimension.detail}
                    </Text>
                  </View>

                  <Text
                    className="font-body-semibold text-sm"
                    style={{ color: colorForDimension(dimension.key) }}
                  >
                    {dimension.score}%
                  </Text>
                </View>
              );
            })}
          </View>

          <Narrative title="What's working well" body={resilience.coreStrengths} />
          <Narrative title="Where to be mindful" body={resilience.potentialFriction} />
          <Narrative title="How to improve" body={resilience.growthOpportunities} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Narrative({ title, body }: { title: string; body: string }) {
  return (
    <View className="gap-1.5 rounded-[20px] p-4" style={{ backgroundColor: colors.cosmic.surface }}>
      <Text className="font-display text-base" style={{ color: colors.cosmic.textPrimary }}>
        {title}
      </Text>
      <Text className="font-sans text-sm" style={{ color: colors.cosmic.textMuted }}>
        {body}
      </Text>
    </View>
  );
}
