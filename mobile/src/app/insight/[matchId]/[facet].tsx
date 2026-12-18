import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { useInsight } from '@/features/engagement/hooks';
import { ApiRequestError } from '@/lib/api';
import { colors } from '@/theme/tokens';

/** Characters shown before "Read more" clips the body. */
const CLAMP = 120;

/**
 * Deep insight for one Cosmic Blueprint facet: where you align, where you may
 * differ, and what it means.
 *
 * A cosmic surface, so it is written against the cosmic palette directly rather
 * than the light-canvas classes the rest of the app uses — this screen is always
 * dark, it does not follow a `tone` prop.
 *
 * When the insight is locked the server sends no facets at all, so the three
 * cards fall back to describing what each section *would* cover and the screen
 * offers the unlock instead of pretending to have content behind a blur.
 */
export default function FacetInsightScreen() {
  const router = useRouter();
  const { matchId, facet: facetKey } = useLocalSearchParams<{ matchId: string; facet: string }>();
  const { data, isLoading, error } = useInsight(matchId);

  const locked = error instanceof ApiRequestError && error.code === 'INSIGHT_LOCKED';

  // `insight` is null until the pair has enough answered to score at all, which
  // reads the same as locked from this screen's point of view: no narrative.
  const insight = data?.insight ?? null;
  const facet = insight?.facets.find((f) => f.key === facetKey) ?? null;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.cosmic.canvas }}>
      <View className="flex-row items-center justify-between px-5 pb-4 pt-2">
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
          <View
            className="rounded-full px-4 py-2"
            style={{ backgroundColor: colors.cosmic.raised }}
          >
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
      ) : (
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10" showsVerticalScrollIndicator={false}>
          <View className="gap-1 pb-1">
            <Text
              className="font-display text-2xl"
              style={{ color: colors.cosmic.textPrimary }}
            >
              {facet ? facet.label : 'Deep insight'}
            </Text>
            <Text className="font-sans text-sm" style={{ color: colors.cosmic.textMuted }}>
              {facet?.narrative.subtitle ?? 'What this dimension covers'}
            </Text>
          </View>

          <Card
            title="Where you align"
            body={facet?.narrative.align}
            placeholder="Where you naturally connect and feel in sync"
          />
          <Card
            title="Where it may differ"
            body={facet?.narrative.differ}
            placeholder="Where misunderstandings or friction may arise"
          />
          <Card
            title="What this means"
            body={facet?.narrative.meaning}
            placeholder="How this affects your long-term compatibility"
          />

          {locked || !facet ? (
            <Button
              title="Unlock full compatibility"
              className="mt-4"
              onPress={() => router.push(`/insight/${matchId}`)}
            />
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/**
 * One gradient card. With a body it clamps and offers Read more; without one it
 * shows the placeholder describing the section and a lock, which is the locked
 * state in the design.
 */
function Card({
  title,
  body,
  placeholder,
}: {
  title: string;
  body?: string;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);

  const clipped = body !== undefined && body.length > CLAMP;
  const shown = body === undefined ? placeholder : open || !clipped ? body : `${body.slice(0, CLAMP)}…`;

  return (
    <View
      className="gap-2 rounded-[24px] px-5 py-5"
      style={{ backgroundColor: colors.cosmic.raised }}
    >
      <View className="flex-row items-center gap-2">
        <Text
          className="flex-1 font-display text-lg"
          style={{ color: colors.cosmic.textPrimary }}
        >
          {title}
        </Text>
        {body === undefined ? <Lock size={14} color={colors.cosmic.textMuted} /> : null}
      </View>

      <Text className="font-sans text-sm" style={{ color: colors.cosmic.textMuted }}>
        {shown}
        {clipped ? (
          <Text
            onPress={() => setOpen((v) => !v)}
            className="font-body-medium"
            style={{ color: colors.accent[500] }}
          >
            {open ? ' Read less' : ' Read more'}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}
