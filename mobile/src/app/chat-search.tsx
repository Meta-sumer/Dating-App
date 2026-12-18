import { useRouter } from 'expo-router';
import { ChevronLeft, SearchX } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { useMatches } from '@/features/matches/hooks';
import { sampled } from '@/theme/tokens';
import type { MatchSummary } from '@/types/api';

/**
 * Search across conversations (design: the "James ca" screens).
 *
 * Filtering happens on the device against the already-loaded match list rather
 * than through a new endpoint: `GET /matches` returns every match with its last
 * message, so the whole searchable set is in the cache and a round trip per
 * keystroke would buy nothing.
 */
export default function ChatSearchScreen() {
  const router = useRouter();
  const { data: matches } = useMatches();
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!needle) return matches ?? [];
    return (matches ?? []).filter(
      (m) =>
        m.otherUser.displayName.toLowerCase().includes(needle) ||
        (m.lastMessage?.body.toLowerCase().includes(needle) ?? false),
    );
  }, [matches, needle]);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 border-b border-ink-200 px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>

        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Search chats"
          placeholderTextColor={sampled.textMuted}
          className="flex-1 font-sans text-base text-ink-900"
        />
      </View>

      <FlatList
        data={results}
        keyExtractor={(m) => m.id}
        contentContainerClassName="pb-6"
        ListEmptyComponent={
          needle ? (
            <EmptyState
              Icon={SearchX}
              title="Nothing matched your search"
              body="Try another name, keyword or conversation."
            />
          ) : null
        }
        renderItem={({ item }) => <Row match={item} needle={needle} onOpen={() => router.push(`/chat/${item.id}`)} />}
      />
    </SafeAreaView>
  );
}

function Row({
  match,
  needle,
  onOpen,
}: {
  match: MatchSummary;
  needle: string;
  onOpen: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      className="flex-row items-center gap-3 px-5 py-3 active:opacity-60"
    >
      <Avatar url={match.otherUser.photoUrl} size={48} />

      <View className="flex-1 gap-0.5">
        <Highlighted text={match.otherUser.displayName} needle={needle} />
        <Text className="font-sans text-xs text-ink-500" numberOfLines={1}>
          {match.lastMessage ? `${match.lastMessage.isMine ? 'You: ' : ''}${match.lastMessage.body}` : 'Say hello!'}
        </Text>
      </View>

      {match.unreadCount > 0 ? (
        <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5">
          <Text className="font-body-medium text-2xs text-ink-50">{match.unreadCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * The design bolds the matched run inside the name ("James **Ca**rter"). Split
 * on the first occurrence only — highlighting every occurrence would leave a
 * short query flickering bold across the whole string.
 */
function Highlighted({ text, needle }: { text: string; needle: string }) {
  const at = needle ? text.toLowerCase().indexOf(needle) : -1;

  if (at === -1) {
    return <Text className="font-body-semibold text-sm text-ink-900">{text}</Text>;
  }

  return (
    <Text className="text-sm text-ink-900">
      <Text className="font-sans">{text.slice(0, at)}</Text>
      <Text className="font-body-semibold">{text.slice(at, at + needle.length)}</Text>
      <Text className="font-sans">{text.slice(at + needle.length)}</Text>
    </Text>
  );
}
