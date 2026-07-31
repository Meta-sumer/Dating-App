import { formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useMatches } from '@/features/matches/hooks';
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
      <View className="px-5 pb-2 pt-2">
        <Txt variant="title" className="text-2xl">
          Chats
        </Txt>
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
            <View className="items-center gap-2 px-5 py-16">
              <Txt variant="title" className="text-center">
                No matches yet
              </Txt>
              <Txt variant="body" className="text-center">
                Keep exploring — conversations show up here once you match.
              </Txt>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-5 py-3 active:opacity-60"
            onPress={() => router.push(`/chat/${item.id}`)}
          >
            <Avatar url={item.otherUser.photoUrl} size={48} />

            <View className="flex-1 gap-0.5">
              <Text className="font-body-semibold text-sm text-ink-900">
                {item.otherUser.displayName}
              </Text>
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
                source={{ uri: m.otherUser.photoUrl }}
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

