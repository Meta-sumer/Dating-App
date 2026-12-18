import { useRouter } from 'expo-router';
import {
  CloudOff,
  Heart,
  SearchX,
  SlidersHorizontal,
  UserRoundPen,
  X,
} from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { DailyPreview } from '@/components/discovery/daily-preview';
import { ModeToggle } from '@/components/discovery/mode-toggle';
import { HeroCard } from '@/components/profile/hero-card';
import { PhotoMosaic } from '@/components/profile/photo-mosaic';
import { ProfileChips } from '@/components/profile/chips';
import { ZodiacChips } from '@/components/profile/zodiac-chips';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { Wordmark } from '@/components/ui/wordmark';
import { useDeck, useSwipe } from '@/features/discovery/hooks';
import { useSubscription } from '@/features/engagement/hooks';
import { useMyProfile, useSavePreferences } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { colors, sampled } from '@/theme/tokens';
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

  // The whole deck surface inverts in COSMIC. Driven by the same server-reported
  // `mode` as the toggle, so an unentitled COSMIC preference never darkens a
  // screen that is actually serving TERRA results.
  const cosmic = mode === 'COSMIC';
  const tone = cosmic ? ('cosmic' as const) : ('light' as const);
  const cardClass = cosmic
    ? 'border-cosmic-border bg-cosmic-surface'
    : 'border-ink-300/30 bg-ink-50';
  // Passed to Txt as a tone rather than appended as a colour class — see the
  // note in components/ui/text.tsx about conflicting NativeWind utilities.
  const txtTone = cosmic ? ('cosmic' as const) : ('light' as const);

  function act(action: SwipeAction) {
    if (!card) return;
    swipe.mutate({ targetUserId: card.userId, action });
  }

  const swipeError = swipe.error ? toApiError(swipe.error) : null;
  const deckError = error ? toApiError(error) : null;

  return (
    <Screen edges={['top']} contentClassName="px-5" tone={tone}>
      <Header onFilter={() => router.push('/filter')} cosmic={cosmic} />

      {/* The design leads with the daily card, then the lens toggle, then the deck. */}
      <DailyPreview onOpen={() => router.push('/daily')} />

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
      ) : deckError?.code === 'PROFILE_INCOMPLETE' || deckError?.code === 'PROFILE_MISSING' ? (
        // The deck is not empty — it was never asked for. Sending the user to
        // fix their profile is the only useful thing this screen can do.
        <EmptyState
          Icon={UserRoundPen}
          title="Complete your profile"
          body="Add a photo and your basics so we can start showing you people."
          actionLabel="Finish setting up"
          onAction={() => router.push('/(onboarding)/name')}
          tone={tone}
        />
      ) : error ? (
        <EmptyState
          Icon={CloudOff}
          title="Couldn’t load your deck"
          body={toApiError(error).message}
          actionLabel="Try again"
          onAction={() => void refetch()}
          tone={tone}
        />
      ) : !card ? (
        <EmptyState
          Icon={SearchX}
          title="No matches found"
          body="Try adjusting your preferences to explore more connections."
          actionLabel="Adjust filters"
          onAction={() => router.push('/filter')}
          tone={tone}
        />
      ) : (
        <>
          {/* The design scrolls one whole profile rather than stacking swipeable
              cards, so the deck's head is rendered as a page and the action bar
              floats above it. */}
          <ScrollView
            // Bounded to the space left over, not to its content. Without this
            // the ScrollView grows past the screen, so the profile cannot be
            // scrolled and the absolutely-placed action bar anchors to the
            // bottom of that overflow rather than to the bottom of the screen.
            className="flex-1"
            showsVerticalScrollIndicator={false}
            // No bottom overlay to clear now that the action bar sits below.
            contentContainerClassName="gap-4 pb-2"
            // Reset to the top when the next profile takes the head of the deck.
            key={card.userId}
          >
            <HeroCard
              photoUrl={card.photos[0]?.url}
              displayName={card.displayName}
              age={card.age}
              distanceKm={card.distanceKm}
              strapline={card.strapline ?? card.bio}
              isVerified={card.isVerified}
              repliesFast={card.repliesFast}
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
              diet={card.diet}
              relationshipIntent={card.relationshipIntent}
              pronouns={card.pronouns}
              tone={tone}
            />

            {cosmic ? <ZodiacChips chart={card.chart} tone="cosmic" /> : null}

            <PhotoMosaic photos={card.photos.slice(1)} />

            {/* The design's prompt cards ("What Matters to you"). */}
            {card.prompts.map((p) => (
              <View
                key={p.slug}
                className={`gap-2 rounded-[24px] border p-4 ${cardClass}`}
              >
                <Txt variant="heading" tone={txtTone} className="font-body-medium">
                  {p.question}
                </Txt>
                <Txt variant="body" tone={txtTone}>{p.answer}</Txt>
              </View>
            ))}

            {card.bio ? (
              <View className={`gap-2 rounded-[24px] border p-4 ${cardClass}`}>
                <Txt variant="heading" tone={txtTone} className="font-body-medium">
                  What Matters to you
                </Txt>
                <Txt variant="body" tone={txtTone}>{card.bio}</Txt>
              </View>
            ) : null}

            {card.interests.length > 0 ? (
              <View className={`gap-3 rounded-[24px] border p-4 ${cardClass}`}>
                <Txt variant="heading" tone={txtTone} className="font-body-medium">
                  Interests
                </Txt>
                <View className="flex-row flex-wrap gap-2">
                  {card.interests.map((i) => (
                    <View
                      key={i.slug}
                      className={`rounded-full px-2.5 py-2 ${cosmic ? 'bg-cosmic-raised' : 'bg-ink-300/10'}`}
                    >
                      {/* A caption that wants primary weight, so it names its own
                          colour — which now wins over the tone by design. */}
                      <Txt variant="caption" className={cosmic ? 'text-cosmic-textPrimary' : 'text-ink-900'}>
                        {i.emoji ? `${i.emoji} ` : ''}
                        {i.label}
                      </Txt>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {/* Last in the scroll rather than pinned over it: the buttons come
                into view at the end of the profile, the same way the cards
                above them do. */}
            <ActionBar
              onPass={() => act('PASS')}
              onLike={() => act('LIKE')}
              busy={swipe.isPending}
            />
          </ScrollView>
        </>
      )}
    </Screen>
  );
}

function Header({ onFilter, cosmic }: { onFilter: () => void; cosmic: boolean }) {
  const iconColor = cosmic ? colors.cosmic.textPrimary : sampled.textPrimary;
  const buttonClass = cosmic
    ? 'border-cosmic-border bg-cosmic-surface'
    : 'border-ink-300 bg-ink-50';
  return (
    <View className="flex-row items-center justify-between py-2">
      <Wordmark size="sm" tone={cosmic ? 'cosmic' : 'light'} />
      <View className="flex-row gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filters"
          onPress={onFilter}
          className={`h-10 w-10 items-center justify-center rounded-xl border ${buttonClass}`}
        >
          <SlidersHorizontal size={20} color={iconColor} />
        </Pressable>
      </View>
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
/**
 * The end of the profile, not an overlay.
 *
 * The buttons are the last thing in the scroll, so they arrive after the cards
 * rather than sitting over the photos — nothing ever passes underneath them.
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
    <View className="flex-row items-center gap-4 pb-1 pt-2">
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
