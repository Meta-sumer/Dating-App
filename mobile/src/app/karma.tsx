import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useKarma } from '@/features/engagement/hooks';
import { sampled } from '@/theme/tokens';
import type { KarmaReason } from '@/types/api';

const REASONS: Record<KarmaReason, string> = {
  PROFILE_COMPLETED: 'Completed your profile',
  AUDIT_COMPLETED: 'Finished the starter audit',
  FIRST_MESSAGE: 'Started a conversation',
  REPLIED_QUICKLY: 'Replied quickly',
  REPORTED_CONTENT_UPHELD: 'Helped keep Ného safe',
  REPORTED_CONTENT_AGAINST: 'Reported content against you was upheld',
  DAILY_ACTIVE: 'Opened Ného today',
  UNMATCH_PENALTY: 'Unmatched a conversation',
};

export default function KarmaScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useKarma();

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
          Karma
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Close</Txt>
        </Pressable>
      </View>

      <View className="items-center gap-1 px-5 pb-6 pt-2">
        <Text className="font-body-semibold text-4xl text-ink-900">{data?.balance ?? 0}</Text>
        {/* The balance is the sum of the ledger below, never a stored counter, so
            the number and the history cannot drift apart. */}
        <Txt variant="caption" className="text-center">
          Earned by showing up, finishing your profile and starting conversations.
        </Txt>
      </View>

      <FlatList
        data={data?.events ?? []}
        keyExtractor={(e) => e.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        contentContainerClassName="pb-6"
        ItemSeparatorComponent={() => <View className="h-px bg-ink-200" />}
        ListEmptyComponent={
          <View className="items-center px-5 py-16">
            <Txt variant="body" className="text-center">
              No karma yet — finish your profile to get started.
            </Txt>
          </View>
        }
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 px-5 py-3">
            <View className="flex-1 gap-0.5">
              <Txt variant="label">{item.note ?? REASONS[item.reason]}</Txt>
              <Txt variant="caption">{format(new Date(item.createdAt), 'd MMM, h:mm a')}</Txt>
            </View>
            <Text
              className={`font-body-medium text-sm ${item.delta >= 0 ? 'text-ink-900' : 'text-danger'}`}
            >
              {item.delta >= 0 ? '+' : ''}
              {item.delta}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}
