import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ChevronLeft, Lock, MapPin, Sparkles, TimerReset } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useDailyBatch, useUnlockDailyPick } from '@/features/discovery/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { DailyPick } from '@/types/api';

/**
 * "Your Daily 10" — a curated batch that turns over at midnight.
 *
 * The locked tiles are not blurred photos. The server never sends the photo or
 * the name for a slot the viewer has not paid for, so there is nothing to blur;
 * the tile is a placeholder that shows only what the design puts *through* the
 * blur anyway — the match score and the distance.
 */
export default function DailyScreen() {
  const router = useRouter();
  const { data: batch, isLoading, error, refetch } = useDailyBatch();
  const unlock = useUnlockDailyPick();

  const [unlockError, setUnlockError] = useState<string>();
  const [confirming, setConfirming] = useState<DailyPick | null>(null);

  async function confirmUnlock() {
    if (!confirming?.locked) return;
    setUnlockError(undefined);
    try {
      await unlock.mutateAsync(confirming.position);
      setConfirming(null);
    } catch (err) {
      const e = toApiError(err);
      setConfirming(null);
      setUnlockError(
        e.code === 'KARMA_INSUFFICIENT'
          ? `You need ${confirming.unlockCost} Karma to reveal this one.`
          : e.message,
      );
    }
  }

  if (isLoading) {
    return (
      <Screen contentClassName="items-center justify-center">
        <ActivityIndicator color={sampled.action} />
      </Screen>
    );
  }

  if (error || !batch) {
    return (
      <Screen scroll contentClassName="gap-4 pt-2">
        <BackRow onPress={() => router.back()} />
        <Txt variant="title">Today’s picks didn’t load</Txt>
        <Txt variant="caption">{error ? toApiError(error).message : 'Please try again.'}</Txt>
        <Button title="Try again" onPress={() => void refetch()} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-5 pt-2">
      {/* The design pairs the back button with the countdown on one row, so the
          title below it gets the full width. */}
      <View className="flex-row items-center justify-between">
        <BackRow onPress={() => router.back()} />
        <Countdown until={batch.refreshesAt} onElapsed={() => void refetch()} />
      </View>

      <View className="gap-1">
        <Txt variant="title" className="text-2xl">
          Your Daily 10
        </Txt>
        <Txt variant="caption">
          Curated for fidelity, not volume
        </Txt>
      </View>

      {batch.picks.length === 0 ? (
        <View className="gap-3 rounded-[24px] border border-ink-300/40 p-6">
          <Txt variant="label">No picks today</Txt>
          <Txt variant="caption">
            We could not find ten people inside your filters. Widening your distance or age range
            usually fixes it.
          </Txt>
          <Button title="Open filters" variant="secondary" onPress={() => router.push('/filter')} />
        </View>
      ) : (
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {batch.picks.map((pick) => (
            <Tile
              key={pick.position}
              pick={pick}
              busy={unlock.isPending}
              onOpen={() => router.push('/(tabs)/discover')}
              // Tapping asks first. Spending Karma is irreversible, so the
              // design puts a confirmation between the tile and the charge.
              onUnlock={() => setConfirming(pick)}
            />
          ))}
        </View>
      )}

      {unlockError ? (
        <Txt variant="caption" className="text-danger">
          {unlockError}
        </Txt>
      ) : null}

      {/* The design closes the grid with a line that changes meaning: everything
          revealed is the end of the day's set, anything still locked is the end
          of the *free* part of it. */}
      {batch.picks.length > 0 ? (
        <View className="items-center gap-1 pt-2">
          <Txt variant="label">
            {batch.allRevealed ? "That's your Daily set!" : "That's your free picks for today!"}
          </Txt>
          <Txt variant="caption" className="text-center">
            {batch.allRevealed
              ? 'Come back tomorrow for more.'
              : 'Unlock more high-quality matches'}
          </Txt>
        </View>
      ) : null}

      {!batch.allRevealed && batch.picks.some((p) => p.locked) ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/subscription')}
          className="gap-1 rounded-[24px] bg-ink-900 p-5 active:opacity-90"
        >
          <Txt variant="label" className="text-ink-50">
            Upgrade your journey
          </Txt>
          <Text className="font-sans text-xs text-ink-200">
            NÉHO Beyond reveals all ten every day, plus Cosmic mode and the full filter set.
          </Text>
        </Pressable>
      ) : null}

      <Button
        title="View more profiles"
        variant="secondary"
        onPress={() => router.push('/(tabs)/discover')}
      />

      <UnlockPickSheet
        pick={confirming}
        busy={unlock.isPending}
        onConfirm={() => void confirmUnlock()}
        onClose={() => setConfirming(null)}
      />
    </Screen>
  );
}

/**
 * The design's "This is a strong match" confirmation.
 *
 * A locked pick carries a score but no name or photo — the server withholds
 * those — so the sheet leads with the one honest thing it knows, and says
 * nothing about who the person is.
 */
function UnlockPickSheet({
  pick,
  busy,
  onConfirm,
  onClose,
}: {
  pick: DailyPick | null;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const locked = pick?.locked ? pick : null;

  return (
    <Modal
      visible={locked !== null}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="gap-3 rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-6"
        >
          <Txt variant="heading" className="text-center font-body-medium">
            {locked && locked.matchScore !== null && locked.matchScore >= 80
              ? 'This is a strong match'
              : 'Reveal this pick'}
          </Txt>

          <Txt variant="body" className="text-center">
            {locked?.matchScore !== null && locked?.matchScore !== undefined
              ? `You share ${locked.matchScore}% compatibility.`
              : 'There is not enough answered yet to score this one.'}
          </Txt>

          {/* The design's second line. It names the dimension the score came
              from, which is the one thing about the pair a lock can reveal. */}
          {locked?.strapline ? (
            <Txt variant="caption" className="-mt-2 text-center">
              {locked.strapline}
            </Txt>
          ) : null}

          <Button
            title={`Unlock with ${locked?.unlockCost ?? 0} Karma coins`}
            loading={busy}
            onPress={onConfirm}
          />
          <Button title="Maybe later" variant="secondary" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function BackRow({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-xl border border-ink-300"
    >
      <ChevronLeft size={22} color={sampled.textPrimary} />
    </Pressable>
  );
}

/**
 * Ticks once a second off the server's `refreshesAt`. Driven by the absolute
 * instant rather than a decrementing counter so a backgrounded app comes back
 * showing the right number instead of however long it was asleep.
 */
function Countdown({ until, onElapsed }: { until: string; onElapsed: () => void }) {
  const target = new Date(until).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, target - Date.now()));

  useEffect(() => {
    const id = setInterval(() => {
      const next = Math.max(0, target - Date.now());
      setRemaining(next);
      if (next === 0) onElapsed();
    }, 1000);
    return () => clearInterval(id);
    // `onElapsed` is a fresh closure every render; depending on it would reset
    // the interval each tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const total = Math.floor(remaining / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const label = `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;

  return (
    <View className="flex-row items-center gap-2 rounded-full bg-ink-300/15 px-3.5 py-2">
      <TimerReset size={15} color={sampled.textMuted} />
      <Txt variant="caption">Next batch in</Txt>
      {/* Tabular figures would be better, but Poppins has none — the fixed width
          keeps the row from jittering as digits change. */}
      <Text className="w-[68px] font-body-semibold text-xs text-ink-900">{label}</Text>
    </View>
  );
}

function Tile({
  pick,
  busy,
  onOpen,
  onUnlock,
}: {
  pick: DailyPick;
  busy: boolean;
  onOpen: () => void;
  onUnlock: (position: number) => void;
}) {
  if (!pick.locked) {
    const { card } = pick;
    const photo = card.photos[0]?.url;

    return (
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        className="h-56 w-[48%] overflow-hidden rounded-[20px] bg-ink-200 active:opacity-90"
      >
        {photo ? (
          <Image
            source={{ uri: resolveMediaUrl(photo) }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Txt variant="caption">No photo</Txt>
          </View>
        )}

        {card.matchScore !== null ? <ScoreBadge score={card.matchScore} /> : null}

        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
          locations={[0.55, 1]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' }}
        />
        <View className="absolute bottom-2.5 left-2.5 right-2.5">
          <Text numberOfLines={1} className="font-body-semibold text-sm text-ink-50">
            {card.displayName}, {card.age}
          </Text>
          {card.strapline !== null ? (
            <Text numberOfLines={1} className="font-sans text-2xs text-ink-200">
              {card.strapline}
            </Text>
          ) : card.distanceKm !== null ? (
            <Text className="font-sans text-2xs text-ink-200">{card.distanceKm} km away</Text>
          ) : null}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Locked pick, ${pick.unlockCost} Karma to reveal`}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={() => onUnlock(pick.position)}
      className={`h-56 w-[48%] overflow-hidden rounded-[20px] bg-ink-300 active:opacity-90 ${
        busy ? 'opacity-60' : ''
      }`}
    >
      {pick.matchScore !== null ? <ScoreBadge score={pick.matchScore} /> : null}

      {/* The design blurs a photo here. There is nothing to blur: the server
          never sends the photo, the name or the id for a slot that has not been
          paid for, so the tile is a surface rather than a hidden picture. */}
      <View className="absolute inset-0 items-center justify-center">
        <View className="flex-row items-center gap-1.5 rounded-full bg-primary-900/55 px-3 py-1.5">
          <Lock size={12} color={sampled.canvas} />
          <Text className="font-body-medium text-2xs text-ink-50">Unlock</Text>
        </View>
      </View>

      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']}
        locations={[0.55, 1]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' }}
      />
      <View className="absolute bottom-2.5 left-2.5 right-2.5">
        {/* Where the design prints a name. The strapline describes the pair
            rather than the person, so it is the one line that can be shown. */}
        <Text numberOfLines={1} className="font-body-semibold text-sm text-ink-50">
          {pick.strapline ?? 'Hidden for now'}
        </Text>
        {pick.distanceKm !== null ? (
          <View className="flex-row items-center gap-1">
            <MapPin size={11} color={sampled.canvas} />
            <Text className="font-sans text-2xs text-ink-200">{pick.distanceKm} km away</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * The design's score tag: a dark chip in the top-right corner of a tile, on
 * both revealed and locked cards.
 */
function ScoreBadge({ score }: { score: number }) {
  return (
    <View className="absolute right-0 top-0 flex-row items-center gap-1 rounded-bl-2xl bg-primary-900/85 px-2.5 py-1.5">
      <Sparkles size={11} color={sampled.canvas} />
      <Text className="font-body-semibold text-2xs text-ink-50">{score}%</Text>
    </View>
  );
}
