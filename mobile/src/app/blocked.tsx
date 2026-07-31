import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useBlocks, useUnblock } from '@/features/safety/hooks';
import { sampled } from '@/theme/tokens';

export default function BlockedScreen() {
  const router = useRouter();
  const { data: blocks, isLoading, refetch, isRefetching } = useBlocks();
  const unblock = useUnblock();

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
          Blocked
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      <FlatList
        data={blocks ?? []}
        keyExtractor={(b) => b.blocked.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        contentContainerClassName="pb-6"
        ItemSeparatorComponent={() => <View className="h-px bg-ink-200" />}
        ListEmptyComponent={
          <View className="items-center gap-2 px-5 py-16">
            <Txt variant="title" className="text-center">
              Nobody blocked
            </Txt>
            <Txt variant="body" className="text-center">
              Blocking someone hides you from each other and ends any match.
            </Txt>
          </View>
        }
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 px-5 py-3">
            <Avatar url={item.blocked.profile?.photos[0]?.url ?? null} size={44} />

            <View className="flex-1 gap-0.5">
              <Txt variant="label">{item.blocked.profile?.displayName ?? 'Someone'}</Txt>
              <Txt variant="caption">
                Blocked {format(new Date(item.createdAt), 'd MMM yyyy')}
              </Txt>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => unblock.mutate(item.blocked.id)}
              disabled={unblock.isPending}
              className="rounded-md border border-ink-300 px-4 py-2 active:opacity-70"
            >
              <Txt variant="label">Unblock</Txt>
            </Pressable>
          </View>
        )}
      />
    </Screen>
  );
}
