import { formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { BellOff, MessagesSquare, Search } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { usePresenceSet } from '@/features/realtime/presence';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/empty-state';
import { Txt } from '@/components/ui/text';
import { useMatches } from '@/features/matches/hooks';
import { useMutedMatches } from '@/features/matches/muted';
import { resolveMediaUrl } from '@/lib/api';
import { sampled } from '@/theme/tokens';
import type { MatchSummary } from '@/types/api';

/** `11:35 PM` today, `Yesterday`, else a compact age like `3d`. */
function stamp(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (isToday(date)) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (isYesterday(date)) return 'Yesterday';
  return formatDistanceToNowStrict(date, { addSuffix: false });
}

export default function ChatsScreen() {
  const router = useRouter();
  const { data: matches, isLoading, refetch, isRefetching } = useMatches();
  // One listener for the whole list rather than one per row.
  const online = usePresenceSet(
    (matches ?? []).filter((m) => m.otherUser.isOnline).map((m) => m.otherUser.userId),
  );
  const { isMuted } = useMutedMatches();

  // The design splits matches in two: those you have not spoken to yet run along
  // the top as "New connections", the rest are the conversation list.
  const fresh = (matches ?? []).filter((m) => m.lastMessage === null);
  const threads = (matches ?? []).filter((m) => m.lastMessage !== null);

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
      <View className="flex-row items-center justify-between px-5 pb-2 pt-2">
        <Txt variant="title" className="text-2xl">
          Chats
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search chats"
          onPress={() => router.push('/chat-search')}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center"
        >
          <Search size={20} color={sampled.textPrimary} />
        </Pressable>
      </View>

      <FlatList
        data={threads}
        keyExtractor={(m) => m.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        contentContainerClassName="pb-6"
        ListHeaderComponent={
          fresh.length > 0 ? <NewConnections matches={fresh} /> : null
        }
        ListEmptyComponent={
          fresh.length === 0 ? (
            <EmptyState
              Icon={MessagesSquare}
              title="No matches found"
              body="Conversations show up here once you and someone else both say yes."
              actionLabel="Start exploring"
              onAction={() => router.push('/(tabs)/discover')}
            />
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-5 py-3 active:opacity-60"
            onPress={() => router.push(`/chat/${item.id}`)}
          >
            <View>
              <Avatar url={item.otherUser.photoUrl} size={48} />
              {/* The design's online dot, sitting on the avatar. Driven by the
                  live socket signal, so it disappears the moment they go. */}
              {online.has(item.otherUser.userId) ? (
                <View className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-ink-50 bg-success" />
              ) : null}
            </View>

            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-1.5">
                <Text className="font-body-semibold text-sm text-ink-900">
                  {item.otherUser.displayName}
                </Text>
                {isMuted(item.id) ? <BellOff size={12} color={sampled.textMuted} /> : null}
              </View>
              <Text className="font-sans text-xs text-ink-500" numberOfLines={1}>
                {item.lastMessage?.isMine ? 'You: ' : ''}
                {item.lastMessage?.body}
              </Text>
            </View>

            <View className="items-end gap-1.5">
              <Text className="font-sans text-2xs text-ink-500">
                {stamp(item.lastMessage?.createdAt ?? item.lastMessageAt)}
              </Text>
              {item.unreadCount > 0 ? (
                <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5">
                  <Text className="font-body-medium text-2xs text-ink-50">{item.unreadCount}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

/** Horizontal strip of matches with no messages yet (Figma 1052:10758). */
function NewConnections({ matches }: { matches: MatchSummary[] }) {
  const router = useRouter();

  return (
    <View className="gap-3 pb-4">
      <View className="flex-row items-center justify-between px-5">
        <Text className="font-body-semibold text-sm text-ink-900">New connections</Text>
        {/* The strip already scrolls, so "View all" only earns its place once
            there is more than a screenful behind it. */}
        {matches.length > 4 ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/chat-search')} hitSlop={8}>
            <Text className="font-sans text-xs text-ink-500">View all</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 px-5"
      >
        {matches.map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            onPress={() => router.push(`/chat/${m.id}`)}
            className="h-[100px] w-[76px] overflow-hidden rounded-xl bg-ink-200"
          >
            {m.otherUser.photoUrl ? (
              <Image
                source={{ uri: resolveMediaUrl(m.otherUser.photoUrl) }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : null}
            <View className="absolute bottom-0 left-0 right-0 bg-primary-900/50 px-1.5 py-1">
              <Text className="font-sans text-2xs text-ink-50" numberOfLines={1}>
                {m.otherUser.displayName}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

