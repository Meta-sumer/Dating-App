import { format, isToday, isYesterday } from 'date-fns';
import { useRouter } from 'expo-router';
import { ChevronLeft, Gift, Lock, ShoppingCart, UserRound } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui/text';
import { useKarma } from '@/features/engagement/hooks';
import { sampled } from '@/theme/tokens';
import type { KarmaEvent, KarmaReason } from '@/types/api';

const REASONS: Record<KarmaReason, string> = {
  WELCOME_BONUS: 'Reward for joining NÉHO',
  PROFILE_COMPLETED: 'Completed your profile',
  AUDIT_COMPLETED: 'Finished the starter audit',
  FIRST_MESSAGE: 'Started a conversation',
  REPLIED_QUICKLY: 'Replied quickly',
  REPORTED_CONTENT_UPHELD: 'Helped keep NÉHO safe',
  DAILY_REWARD: 'Daily check-in reward',
  KARMA_PACK_PURCHASE: 'Karma pack purchase',
  PROFILE_REVEAL: 'Revealed a full profile',
  INSIGHT_UNLOCK: 'Unlocked relationship insights',
  FRICTION_REPORT_UNLOCK: 'Unlocked a friction report',
  COMPATIBILITY_REPORT_UNLOCK: 'Unlocked a compatibility report',
  RECENT_INTEREST_UNLOCK: 'Unlocked Recent Interest',
  REPORTED_CONTENT_AGAINST: 'Reported content against you was upheld',
  UNMATCH_PENALTY: 'Unmatched a conversation',
};

/** The design gives earning, spending and buying distinct glyphs. */
function iconFor(reason: KarmaReason): typeof Gift {
  if (reason === 'KARMA_PACK_PURCHASE') return ShoppingCart;
  if (reason === 'PROFILE_REVEAL') return UserRound;
  if (reason.endsWith('_UNLOCK')) return Lock;
  return Gift;
}

type Row = { kind: 'day'; label: string } | { kind: 'event'; event: KarmaEvent };

function withDayHeadings(events: KarmaEvent[]): Row[] {
  const rows: Row[] = [];
  let last = '';

  for (const event of events) {
    const at = new Date(event.createdAt);
    const label = isToday(at)
      ? `Today, ${format(at, 'MMM d')}`
      : isYesterday(at)
        ? `Yesterday, ${format(at, 'MMM d')}`
        : format(at, 'd MMM yyyy');

    if (label !== last) {
      rows.push({ kind: 'day', label });
      last = label;
    }
    rows.push({ kind: 'event', event });
  }

  return rows;
}

/**
 * The Karma ledger (design: "Karma History"), reached from "View history".
 *
 * The balance in the header is the sum of everything below it — it is derived on
 * the server from the same events, never a stored counter, so the number and the
 * list cannot drift apart.
 */
export default function KarmaHistoryScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useKarma();

  if (isLoading) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 items-center justify-center bg-ink-50">
        <ActivityIndicator size="large" color={sampled.action} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>

        <Txt variant="title" className="flex-1 text-xl">
          Karma History
        </Txt>

        <View className="rounded-full border border-ink-300 px-3 py-1.5">
          <Text className="font-body-semibold text-xs text-ink-900">{data?.balance ?? 0}</Text>
        </View>
      </View>

      <FlatList
        data={withDayHeadings(data?.events ?? [])}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.event.id)}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        contentContainerClassName="pb-6"
        ListEmptyComponent={
          <View className="items-center px-5 py-16">
            <Txt variant="body" className="text-center">
              No karma yet — finish your profile to get started.
            </Txt>
          </View>
        }
        renderItem={({ item: row }) => {
          if (row.kind === 'day') {
            return (
              <Txt variant="caption" className="px-5 pb-1 pt-4">
                {row.label}
              </Txt>
            );
          }

          const event = row.event;
          const Icon = iconFor(event.reason);
          const earned = event.delta >= 0;

          return (
            <View className="flex-row items-center gap-3 px-5 py-3">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-ink-300/10">
                <Icon size={16} color={sampled.textPrimary} />
              </View>

              <View className="flex-1 gap-0.5">
                <Text className="font-body-semibold text-sm text-ink-900">
                  {REASONS[event.reason]}
                </Text>
                {event.note ? <Txt variant="caption">{event.note}</Txt> : null}
              </View>

              <Text
                className={`font-body-semibold text-sm ${earned ? 'text-ink-900' : 'text-danger'}`}
              >
                {earned ? '+' : ''}
                {event.delta}
              </Text>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
