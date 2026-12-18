import { formatDistanceToNowStrict } from 'date-fns';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { HeartHandshake, Lock, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useLikesReceived } from '@/features/discovery/hooks';
import { useUnlockWithKarma } from '@/features/engagement/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { LikeReceived, RecentInterestWindow } from '@/types/api';

function age(dateOfBirth: string): number {
  const born = new Date(dateOfBirth);
  const now = new Date();
  let years = now.getFullYear() - born.getFullYear();
  const beforeBirthday =
    now.getMonth() < born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (beforeBirthday) years -= 1;
  return years;
}

/** `Liked 2h ago` — the pill the design puts on every tile. */
function likedAgo(iso: string): string {
  return `Liked ${formatDistanceToNowStrict(new Date(iso))} ago`;
}

export default function RecentInterestScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useLikesReceived();
  const unlock = useUnlockWithKarma();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState<string>();

  const likes = data?.likes ?? [];
  const window = data?.window;

  async function onUnlockWithKarma() {
    setError(undefined);
    try {
      // No subjectId: the server picks the window, so the client cannot buy a
      // cheaper one than the one it is looking at.
      await unlock.mutateAsync({ kind: 'RECENT_INTEREST' });
      setSheetOpen(false);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  if (isLoading) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={sampled.action} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['top']}>
      <View className="px-5 pb-2 pt-2">
        <Txt variant="title" className="text-2xl">
          Recent Interest
        </Txt>
      </View>

      <FlatList
        data={likes}
        keyExtractor={(item, index) => item.swiper?.id ?? `locked-${index}`}
        numColumns={2}
        columnWrapperClassName="gap-3 px-5"
        contentContainerClassName="gap-3 pb-6"
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        ListEmptyComponent={
          <EmptyState
            Icon={HeartHandshake}
            title="No recent interest yet"
            body="When someone likes your profile, they'll appear here."
            actionLabel="Find people"
            onAction={() => router.push('/(tabs)/discover')}
          />
        }
        renderItem={({ item }) => (
          <Tile item={item} onLocked={() => setSheetOpen(true)} />
        )}
      />

      {window ? (
        <UnlockSheet
          visible={sheetOpen}
          window={window}
          busy={unlock.isPending}
          error={error}
          onGetBeyond={() => {
            setSheetOpen(false);
            router.push('/subscription');
          }}
          onUnlock={() => void onUnlockWithKarma()}
          onClose={() => {
            setError(undefined);
            setSheetOpen(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

/**
 * One tile. A locked entry has no name, photo or id to show — the server never
 * sent them — so it renders a placeholder with the Unlock affordance and only
 * the one fact it does carry: when the like arrived.
 */
function Tile({ item, onLocked }: { item: LikeReceived; onLocked: () => void }) {
  const profile = item.swiper?.profile ?? null;
  const photo = profile?.photos[0]?.url;
  const subtitle = item.strapline ?? profile?.city ?? null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.locked ? 'Locked like' : profile?.displayName}
      onPress={item.locked ? onLocked : undefined}
      className="flex-1 overflow-hidden rounded-2xl bg-ink-200"
      style={{ aspectRatio: 3 / 4 }}
    >
      {photo ? (
        <Image
          source={{ uri: resolveMediaUrl(photo) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      ) : null}

      <View className="absolute left-2 top-2 rounded-full bg-primary-900/70 px-2 py-1">
        <Text className="font-sans text-2xs text-ink-50">{likedAgo(item.createdAt)}</Text>
      </View>

      {item.locked ? (
        <View className="absolute inset-0 items-center justify-center gap-2 px-2">
          <View className="flex-row items-center gap-1.5 rounded-full bg-primary-900/60 px-3 py-1.5">
            <Lock size={12} color={sampled.canvas} />
            <Text className="font-body-medium text-2xs text-ink-50">Unlock</Text>
          </View>
          {/* The one thing a locked tile can say: what the pair has in common. */}
          {item.strapline !== null ? (
            <Text className="text-center font-sans text-2xs text-ink-200" numberOfLines={1}>
              {item.strapline}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="absolute bottom-0 left-0 right-0 bg-primary-900/50 px-2.5 py-2">
          <Text className="font-body-semibold text-sm text-ink-50" numberOfLines={1}>
            {profile ? `${profile.displayName}, ${age(profile.dateOfBirth)}` : 'Someone'}
          </Text>
          {/* The strapline says more than a city name, so it wins the one line. */}
          {subtitle !== null ? (
            <Text className="font-sans text-2xs text-ink-300" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

function UnlockSheet({
  visible,
  window,
  busy,
  error,
  onGetBeyond,
  onUnlock,
  onClose,
}: {
  visible: boolean;
  window: RecentInterestWindow;
  busy: boolean;
  error?: string;
  onGetBeyond: () => void;
  onUnlock: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="gap-4 rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-body-semibold text-lg text-ink-900">Unlock Recent Interest</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
            >
              <X size={20} color={sampled.textPrimary} />
            </Pressable>
          </View>

          <Txt variant="body">
            Unlock likes from the last {window.hours} hours with Karma, or get full access with NÉHO
            Beyond.
          </Txt>

          {error ? (
            <Txt variant="caption" className="text-danger">
              {error}
            </Txt>
          ) : null}

          <Button title="Get NÉHO Beyond" onPress={onGetBeyond} />
          <Button
            title={`Unlock with ${window.cost} Karma`}
            variant="secondary"
            loading={busy}
            onPress={onUnlock}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
