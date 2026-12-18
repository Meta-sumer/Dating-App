import { format, formatDistanceToNowStrict, isToday, isYesterday } from 'date-fns';
import { useRouter } from 'expo-router';
import { Bell, Heart, MessageCircle, Sparkles, Users } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useMarkNotificationsRead, useNotifications } from '@/features/engagement/hooks';
import { sampled } from '@/theme/tokens';
import type { AppNotification, NotificationType } from '@/types/api';

const ICONS: Record<NotificationType, typeof Bell> = {
  MATCH_NEW: Sparkles,
  MESSAGE_NEW: MessageCircle,
  LIKE_RECEIVED: Heart,
  COUPLE_INVITE: Users,
  AUDIT_REMINDER: Bell,
  SYSTEM: Bell,
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useNotifications();
  const markRead = useMarkNotificationsRead();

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
          Notifications
        </Txt>
        {(data?.unreadCount ?? 0) > 0 ? (
          <Pressable onPress={() => markRead.mutate(undefined)} accessibilityRole="button">
            <Txt variant="label">Mark all read</Txt>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.back()} accessibilityRole="button">
            <Txt variant="label">Close</Txt>
          </Pressable>
        )}
      </View>

      <FlatList
        data={withDayHeadings(data?.notifications ?? [])}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.item.id)}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        contentContainerClassName="pb-6"
        ListEmptyComponent={
          <View className="items-center gap-2 px-5 py-16">
            <Txt variant="title" className="text-center">
              Nothing here yet
            </Txt>
            <Txt variant="body" className="text-center">
              Your connections and updates will show up here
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

          const item = row.item;
          const Icon = ICONS[item.type];
          const matchId = item.data?.matchId;

          return (
            <Pressable
              accessibilityRole="button"
              className={`flex-row items-start gap-3 px-5 py-3 active:opacity-60 ${
                item.readAt ? '' : 'bg-ink-100/60'
              }`}
              onPress={() => {
                if (!item.readAt) markRead.mutate(item.id);
                if (matchId) router.push(`/chat/${matchId}`);
              }}
            >
              <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-300/10">
                <Icon size={16} color={sampled.textPrimary} />
              </View>

              <View className="flex-1 gap-0.5">
                <Txt variant="label">{item.title}</Txt>
                {item.body ? (
                  <Txt variant="body" numberOfLines={2}>
                    {item.body}
                  </Txt>
                ) : null}
                <Txt variant="caption">
                  {formatDistanceToNowStrict(new Date(item.createdAt), { addSuffix: true })}
                </Txt>
              </View>

              {!item.readAt ? <View className="mt-2 h-2 w-2 rounded-full bg-primary-600" /> : null}
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

type Row =
  | { kind: 'day'; label: string }
  | { kind: 'item'; item: AppNotification };

/**
 * Interleaves the design's day headings ("Today, May 2" / "Yesterday, May 1" /
 * "Earlier") into the list.
 *
 * Anything older than yesterday collects under one "Earlier" heading rather than
 * getting a date of its own — the design stops distinguishing past that point,
 * and a heading per day would push the list apart for no gain.
 */
function withDayHeadings(notifications: AppNotification[]): Row[] {
  const rows: Row[] = [];
  let last = '';

  for (const item of notifications) {
    const at = new Date(item.createdAt);
    const label = isToday(at)
      ? `Today, ${format(at, 'MMM d')}`
      : isYesterday(at)
        ? `Yesterday, ${format(at, 'MMM d')}`
        : 'Earlier';

    if (label !== last) {
      rows.push({ kind: 'day', label });
      last = label;
    }
    rows.push({ kind: 'item', item });
  }

  return rows;
}
