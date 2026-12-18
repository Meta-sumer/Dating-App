import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  ChevronLeft,
  Heart,
  Hourglass,
  Infinity as InfinityIcon,
  Lightbulb,
  Lock,
  Sparkles,
  Tag,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DonutLegend, ProgressRing, ResilienceDonut } from '@/components/insight/charts';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useInsight, useKarma, useUnlockWithKarma } from '@/features/engagement/hooks';
import { useMatches } from '@/features/matches/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { colors } from '@/theme/tokens';
import type { Facet } from '@/types/api';

/**
 * The design labels the cards far shorter than the facets are named — "Mindset"
 * rather than "Mental Synergy". Keyed by facet so an unmapped one still renders
 * under its full name instead of blank.
 */
/** The score at or above which the design shows its "Divine Match" badge. */
const DIVINE_MATCH_SCORE = 90;

const SHORT_LABEL: Record<string, { label: string; Icon: typeof Heart }> = {
  mental_synergy: { label: 'Mindset', Icon: Lightbulb },
  emotional_depth: { label: 'Emotional', Icon: Heart },
  physical_chemistry: { label: 'Lifestyle', Icon: Tag },
  lifepath_alignment: { label: 'Long-term', Icon: InfinityIcon },
  cosmic: { label: 'Cosmic', Icon: Sparkles },
};

/**
 * Match Insight, drawn as the design's cosmic view.
 *
 * Always dark: it is written against `colors.cosmic` directly rather than the
 * `tone` prop the light-canvas screens take, because this surface never renders
 * light. Every score comes from the compatibility service — a facet the server
 * could not compute simply does not appear.
 */
export default function InsightScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { data: profile } = useMyProfile();
  const { data: matches } = useMatches();

  const { data: karma } = useKarma();
  const unlock = useUnlockWithKarma();
  const insightCost = karma?.costs?.INSIGHT ?? 20;

  const [sheetOpen, setSheetOpen] = useState(false);

  const mode = profile?.preference?.mode ?? 'TERRA';
  const { data, isLoading } = useInsight(matchId, mode);

  const match = matches?.find((m) => m.id === matchId);
  const name = match?.otherUser.displayName ?? 'this match';

  const locked = data?.locked ?? false;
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
            <Text
              className="font-body-medium text-xs"
              style={{ color: colors.cosmic.textPrimary }}
            >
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
      ) : !locked && !insight ? (
        <EmptyState
          Icon={Hourglass}
          title="Compatibility is on its way"
          body={`We'll unlock your shared insights once ${name} completes their details.`}
          tone="cosmic"
        />
      ) : (
        <ScrollView contentContainerClassName="gap-3 px-5 pb-10" showsVerticalScrollIndicator={false}>
          <PairHeader
            mine={profile?.photos[0]?.url}
            theirs={match?.otherUser.photoUrl}
            theirName={match?.otherUser.displayName ?? 'Them'}
            score={insight?.score ?? null}
          />

          {(insight?.facets ?? []).map((facet) => (
            <FacetCard
              key={facet.key}
              facet={facet}
              locked={locked}
              onPress={() =>
                locked ? setSheetOpen(true) : router.push(`/insight/${matchId}/${facet.key}`)
              }
            />
          ))}

          <View
            className="mt-1 items-center gap-3 rounded-[24px] p-5"
            style={{ backgroundColor: colors.cosmic.surface }}
          >
            <Text
              className="font-display text-lg"
              style={{ color: colors.cosmic.textPrimary }}
            >
              Risk &amp; Resilience map
            </Text>
            <Text
              className="text-center font-sans text-xs"
              style={{ color: colors.cosmic.textMuted }}
            >
              {resilience
                ? 'A quick view of how you handle challenges and stability together'
                : 'Understand your stability, conflict patterns, and relationship strength'}
            </Text>

            {resilience ? (
              <>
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
                <Button
                  title="See detailed map →"
                  variant="secondary"
                  onPress={() => router.push(`/insight/${matchId}/resilience`)}
                />
              </>
            ) : (
              <>
                {/* Nothing is blurred here — when the report is locked the server
                    sends no resilience at all, so there is no content to hide. */}
                <View
                  className="my-2 h-[140px] w-[140px] items-center justify-center rounded-full border-8"
                  style={{ borderColor: colors.accent[500] }}
                >
                  <Lock size={26} color={colors.cosmic.textPrimary} />
                </View>
                <Button
                  title="Unlock full compatibility report"
                  onPress={() => setSheetOpen(true)}
                />
              </>
            )}
          </View>
        </ScrollView>
      )}

      <UnlockSheet
        visible={sheetOpen}
        cost={insightCost}
        busy={unlock.isPending}
        error={unlock.error ? toApiError(unlock.error).message : undefined}
        onUnlock={() => {
          unlock.mutate(
            { kind: 'INSIGHT', subjectId: matchId },
            { onSuccess: () => setSheetOpen(false) },
          );
        }}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

/** The two photos with the match score between them. */
function PairHeader({
  mine,
  theirs,
  theirName,
  score,
}: {
  mine?: string;
  theirs?: string | null;
  theirName: string;
  score: number | null;
}) {
  return (
    <View className="flex-row items-center justify-center gap-2 py-2">
      <Avatar url={mine} caption="You" />

      <View className="items-center gap-1.5">
        <View
          className="h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.cosmic.raised }}
        >
          <Text
            className="font-body-semibold text-xs"
            style={{ color: colors.cosmic.textPrimary }}
          >
            {score ?? '—'}%
          </Text>
          <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
            Match
          </Text>
        </View>

        {/* Earned, not decorative — only a genuinely top score gets the badge,
            or it stops meaning anything. */}
        {score !== null && score >= DIVINE_MATCH_SCORE ? (
          <View
            className="flex-row items-center gap-1 rounded-full px-2 py-1"
            style={{ backgroundColor: colors.accent[500] }}
          >
            <Sparkles size={9} color={colors.cosmic.canvas} />
            <Text
              className="font-body-medium text-2xs"
              style={{ color: colors.cosmic.canvas }}
            >
              Divine Match
            </Text>
          </View>
        ) : null}
      </View>

      <Avatar url={theirs ?? undefined} caption={theirName} />
    </View>
  );
}

function Avatar({ url, caption }: { url?: string; caption: string }) {
  return (
    <View className="items-center gap-1">
      <View
        className="h-24 w-32 overflow-hidden rounded-[20px]"
        style={{ backgroundColor: colors.cosmic.raised }}
      >
        {url ? (
          <Image
            source={{ uri: resolveMediaUrl(url) }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
          />
        ) : null}
      </View>
      <Text className="font-sans text-2xs" style={{ color: colors.cosmic.textMuted }}>
        {caption}
      </Text>
    </View>
  );
}

function FacetCard({
  facet,
  locked,
  onPress,
}: {
  facet: Facet;
  locked: boolean;
  onPress: () => void;
}) {
  const short = SHORT_LABEL[facet.key];
  const Icon = short?.Icon ?? Sparkles;

  return (
    <View className="gap-3 rounded-[24px] p-5" style={{ backgroundColor: colors.cosmic.surface }}>
      <View className="flex-row items-start justify-between">
        <ProgressRing value={facet.score} />

        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          className="flex-row items-center gap-1.5 rounded-full px-3 py-2"
          style={{ backgroundColor: colors.cosmic.raised }}
        >
          {locked ? <Lock size={12} color={colors.cosmic.textMuted} /> : null}
          <Text className="font-body-medium text-2xs" style={{ color: colors.cosmic.textPrimary }}>
            {locked ? 'Unlock insight' : 'Deep insight'}
          </Text>
        </Pressable>
      </View>

      <View className="flex-row items-center gap-2">
        <Icon size={18} color={colors.cosmic.textPrimary} />
        <Text className="font-display text-lg" style={{ color: colors.cosmic.textPrimary }}>
          {short?.label ?? facet.label}
        </Text>
      </View>

      <Text className="font-sans text-sm" style={{ color: colors.cosmic.textMuted }}>
        {facet.detail}
      </Text>
    </View>
  );
}

function UnlockSheet({
  visible,
  cost,
  busy,
  error,
  onUnlock,
  onClose,
}: {
  visible: boolean;
  cost: number;
  busy: boolean;
  error?: string;
  onUnlock: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-center bg-primary-900/60 px-6"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="gap-4 rounded-[20px] bg-ink-50 p-5"
        >
          <View className="flex-row items-start justify-between gap-4">
            <Text className="flex-1 font-body-semibold text-lg text-ink-900">
              Compatibility report
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
              <X size={20} color={colors.ink[500]} />
            </Pressable>
          </View>

          <Text className="font-sans text-sm text-ink-500">
            Unlock your full report with all insights, deep analysis, and your complete risk &amp;
            resilience map
          </Text>

          {error ? <Text className="font-sans text-xs text-danger">{error}</Text> : null}

          <Button
            title={`Unlock with ${cost} Karma coins`}
            loading={busy}
            onPress={onUnlock}
          />
          <Button title="Maybe later" variant="secondary" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
