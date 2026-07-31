import { useRouter } from 'expo-router';
import { Heart, SlidersHorizontal, X } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { ModeToggle } from '@/components/discovery/mode-toggle';
import { HeroCard } from '@/components/profile/hero-card';
import { PhotoMosaic } from '@/components/profile/photo-mosaic';
import { ProfileChips } from '@/components/profile/chips';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useDeck, useSwipe } from '@/features/discovery/hooks';
import { useSubscription } from '@/features/engagement/hooks';
import { useMyProfile, useSavePreferences } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { DiscoveryMode, SwipeAction } from '@/types/api';

export default function DiscoverScreen() {
  const router = useRouter();
  const { data: cards, isLoading, error, refetch } = useDeck();
  const { data: profile } = useMyProfile();
  const { data: subscription } = useSubscription();
  const savePreferences = useSavePreferences();
  const swipe = useSwipe();

  // Cards are removed optimistically, so the head of the list is always current.
  const card = cards?.[0];

  // The server is the authority on which lens actually applied — an unentitled
  // COSMIC preference is silently served as TERRA — so the toggle reflects the
  // card's reported mode rather than the stored preference.
  const mode: DiscoveryMode = card?.mode ?? profile?.preference?.mode ?? 'TERRA';
  const cosmicUnlocked = subscription?.entitlements.canUseCosmicMode ?? false;

  function act(action: SwipeAction) {
    if (!card) return;
    swipe.mutate({ targetUserId: card.userId, action });
  }

  const swipeError = swipe.error ? toApiError(swipe.error) : null;

  return (
    <Screen edges={['top']} contentClassName="px-5">
      <Header onFilter={() => router.push('/filter')} />

      <View className="pb-3">
        <ModeToggle
          mode={mode}
          cosmicUnlocked={cosmicUnlocked}
          onChange={(next) => savePreferences.mutate({ mode: next })}
          onLockedPress={() => router.push('/subscription')}
        />
      </View>

      {swipeError?.code === 'DAILY_LIKE_LIMIT' ? (
        <Pressable
          onPress={() => router.push('/subscription')}
          className="mb-3 rounded-md border border-ink-300 bg-ink-100 px-4 py-3"
        >
          <Txt variant="label">{swipeError.message}</Txt>
          <Txt variant="caption">Tap to see plans with more likes.</Txt>
        </Pressable>
      ) : null}

      {isLoading ? (
        <Centered>
          <ActivityIndicator size="large" color={sampled.action} />
        </Centered>
      ) : error ? (
        <Centered>
          <Txt variant="title" className="text-center">
            Couldn&apos;t load your deck
          </Txt>
          <Txt variant="body" className="text-center">
            {toApiError(error).message}
          </Txt>
          <Button title="Try again" onPress={() => void refetch()} fullWidth={false} />
        </Centered>
      ) : !card ? (
        <Centered>
          <Txt variant="title" className="text-center">
            You&apos;re all caught up
          </Txt>
          <Txt variant="body" className="text-center">
            No new profiles nearby right now. Widen your distance or age range in Profile.
          </Txt>
          <Button title="Refresh" onPress={() => void refetch()} fullWidth={false} />
        </Centered>
      ) : (
        <>
          {/* The design scrolls one whole profile rather than stacking swipeable
              cards, so the deck's head is rendered as a page and the action bar
              floats above it. */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerClassName="gap-4 pb-32"
            // Reset to the top when the next profile takes the head of the deck.
            key={card.userId}
          >
            <HeroCard
              photoUrl={card.photos[0]?.url}
              displayName={card.displayName}
              age={card.age}
              distanceKm={card.distanceKm}
              strapline={card.bio}
              likedYou={card.likedYou}
              matchScore={card.matchScore}
              mode={card.mode}
            />

            <ProfileChips
              jobTitle={card.jobTitle}
              city={card.city}
              heightCm={card.heightCm}
              school={card.school}
              educationLevel={card.educationLevel}
              drinking={card.drinking}
              smoking={card.smoking}
              workout={card.workout}
              kids={card.kids}
              pronouns={card.pronouns}
            />

            <PhotoMosaic photos={card.photos.slice(1)} />

            {/* The design's prompt cards ("What Matters to you"). */}
            {card.prompts.map((p) => (
              <View
                key={p.slug}
                className="gap-2 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4"
              >
                <Txt variant="heading" className="font-body-medium">
                  {p.question}
                </Txt>
                <Txt variant="body">{p.answer}</Txt>
              </View>
            ))}

            {card.bio ? (
              <View className="gap-2 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
                <Txt variant="heading" className="font-body-medium">
                  About {card.displayName}
                </Txt>
                <Txt variant="body">{card.bio}</Txt>
              </View>
            ) : null}

            {card.interests.length > 0 ? (
              <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
                <Txt variant="heading" className="font-body-medium">
                  Interests
                </Txt>
                <View className="flex-row flex-wrap gap-2">
                  {card.interests.map((i) => (
                    <View key={i.slug} className="rounded-full bg-ink-300/10 px-2.5 py-2">
                      <Txt variant="caption" className="text-ink-900">
                        {i.emoji ? `${i.emoji} ` : ''}
                        {i.label}
                      </Txt>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <ActionBar onPass={() => act('PASS')} onLike={() => act('LIKE')} busy={swipe.isPending} />
        </>
      )}
    </Screen>
  );
}

function Header({ onFilter }: { onFilter: () => void }) {
  return (
    <View className="flex-row items-center justify-between py-2">
      <Wordmark size="sm" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Filters"
        onPress={onFilter}
        className="h-10 w-10 items-center justify-center rounded-xl border border-ink-300 bg-ink-50"
      >
        <SlidersHorizontal size={20} color={sampled.textPrimary} />
      </Pressable>
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View className="flex-1 items-center justify-center gap-3">{children}</View>;
}

/**
 * Two wide pills pinned to the bottom (Figma 1052:4865/4867) — pass is light,
 * like is filled. The design has no superlike control, so the API's SUPERLIKE
 * action is simply not reachable from this screen.
 */
function ActionBar({
  onPass,
  onLike,
  busy,
}: {
  onPass: () => void;
  onLike: () => void;
  busy: boolean;
}) {
  return (
    <View className="absolute bottom-4 left-0 right-0 flex-row items-center gap-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pass"
        onPress={onPass}
        disabled={busy}
        className={`h-[62px] flex-1 items-center justify-center rounded-full bg-ink-50 shadow-md ${
          busy ? 'opacity-40' : ''
        }`}
      >
        <X size={24} color={sampled.textPrimary} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Like"
        onPress={onLike}
        disabled={busy}
        className={`h-[62px] flex-1 items-center justify-center rounded-full bg-primary-600 shadow-md ${
          busy ? 'opacity-40' : ''
        }`}
      >
        <Heart size={24} color={sampled.canvas} fill={sampled.canvas} />
      </Pressable>
    </View>
  );
}
