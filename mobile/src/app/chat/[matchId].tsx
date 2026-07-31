import { format, isToday, isYesterday } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, CheckCheck, ChevronLeft, Send, Sparkles } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Txt } from '@/components/ui/text';
import { useMarkRead, useMatches, useMessages, useSendMessage } from '@/features/matches/hooks';
import { useRealtime } from '@/features/realtime/provider';
import { getSocket, joinMatch, leaveMatch, sendTyping } from '@/lib/socket';
import { sampled } from '@/theme/tokens';
import type { Message } from '@/types/api';

type Row = { kind: 'message'; message: Message } | { kind: 'day'; label: string; key: string };

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'd MMM yyyy');
}

/** Interleaves day separators between messages, oldest first. */
function withDaySeparators(messages: Message[]): Row[] {
  const rows: Row[] = [];
  let lastDay = '';

  for (const message of messages) {
    const day = dayLabel(message.createdAt);
    if (day !== lastDay) {
      rows.push({ kind: 'day', label: day, key: `day-${day}-${message.id}` });
      lastDay = day;
    }
    rows.push({ kind: 'message', message });
  }

  return rows;
}

export default function ChatScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();

  const { data, isLoading } = useMessages(matchId);
  const { data: matches } = useMatches();
  const send = useSendMessage(matchId);
  const markRead = useMarkRead(matchId);

  const { connected } = useRealtime();
  const [draft, setDraft] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const listRef = useRef<FlatList<Row>>(null);
  const typingStopRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const match = matches?.find((m) => m.id === matchId);
  const messages = useMemo(() => data?.messages ?? [], [data]);
  const rows = useMemo(() => withDaySeparators(messages), [messages]);

  // Opening the thread is the read receipt. Fire once per match.
  useEffect(() => {
    if (matchId) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  // Join the match room so this thread receives live messages and typing. The
  // server verifies membership, so a refused join simply means no live updates —
  // the screen still works off its query.
  useEffect(() => {
    if (!matchId || !connected) return;

    void joinMatch(matchId);
    return () => leaveMatch(matchId);
  }, [matchId, connected]);

  // Typing from the other member. Cleared on a timer because "stopped typing"
  // can be lost to a dropped connection, and a stuck indicator looks broken.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    let clearTimer: ReturnType<typeof setTimeout>;

    const onTyping = (payload: { matchId: string; isTyping: boolean }) => {
      if (payload.matchId !== matchId) return;
      setPeerTyping(payload.isTyping);
      clearTimeout(clearTimer);
      if (payload.isTyping) clearTimer = setTimeout(() => setPeerTyping(false), 4000);
    };

    socket.on('typing', onTyping);
    return () => {
      clearTimeout(clearTimer);
      socket.off('typing', onTyping);
    };
  }, [matchId]);

  /** Announce typing, then stop after a pause rather than on every keystroke. */
  function onDraftChange(next: string) {
    setDraft(next);
    if (!connected) return;

    sendTyping(matchId, next.length > 0);
    clearTimeout(typingStopRef.current);
    typingStopRef.current = setTimeout(() => sendTyping(matchId, false), 2000);
  }

  async function onSend() {
    const body = draft.trim();
    if (!body || send.isPending) return;
    setDraft('');
    clearTimeout(typingStopRef.current);
    sendTyping(matchId, false);
    try {
      await send.mutateAsync(body);
    } catch {
      // Put the text back so a failed send is not silently lost.
      setDraft(body);
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-ink-50">
      <View className="flex-row items-center gap-3 border-b border-ink-200 px-5 pb-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <ChevronLeft size={20} color={sampled.textPrimary} />
        </Pressable>

        <Avatar url={match?.otherUser.photoUrl} size={40} />

        <View className="flex-1">
          <Text className="font-body-semibold text-sm text-ink-900">
            {match?.otherUser.displayName ?? 'Chat'}
          </Text>
          {/* The design shows "Strong match • Online". There is no match-strength
              score and no presence channel in the API, so this shows the one real
              signal available: when they were last active. */}
          {match?.otherUser.lastActiveAt ? (
            <Text className="font-sans text-2xs text-ink-500">
              Active {format(new Date(match.otherUser.lastActiveAt), 'd MMM, h:mm a')}
            </Text>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Match insight"
          onPress={() => router.push(`/insight/${matchId}`)}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <Sparkles size={18} color={sampled.textPrimary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={sampled.action} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={rows}
            keyExtractor={(r) => (r.kind === 'day' ? r.key : r.message.id)}
            contentContainerClassName="gap-2 px-5 py-4"
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View className="items-center py-16">
                <Txt variant="body" className="text-center">
                  Say hello 👋
                </Txt>
              </View>
            }
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View className="items-center py-2">
                  <View className="rounded-full bg-ink-100 px-3 py-1">
                    <Text className="font-sans text-2xs text-ink-500">{item.label}</Text>
                  </View>
                </View>
              ) : (
                <Bubble message={item.message} />
              )
            }
          />
        )}

        {peerTyping ? (
          <View className="px-5 pb-1">
            <Text className="font-sans text-2xs text-ink-500">
              {match?.otherUser.displayName ?? 'They'} is typing…
            </Text>
          </View>
        ) : null}

        <View className="flex-row items-center gap-2 px-5 pb-2 pt-1">
          <View className="flex-1 flex-row items-center rounded-full bg-ink-100 px-4 py-3">
            <TextInput
              value={draft}
              onChangeText={onDraftChange}
              placeholder="Message"
              placeholderTextColor={sampled.textMuted}
              multiline
              maxLength={2000}
              className="flex-1 font-sans text-sm text-ink-900"
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            onPress={() => void onSend()}
            disabled={draft.trim().length === 0 || send.isPending}
            className={`h-11 w-11 items-center justify-center rounded-full bg-primary-600 ${
              draft.trim().length === 0 || send.isPending ? 'opacity-40' : ''
            }`}
          >
            <Send size={18} color={sampled.canvas} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Mine are filled near-black on the right; theirs are light grey on the left. */
function Bubble({ message }: { message: Message }) {
  const mine = message.isMine;

  return (
    <View className={`max-w-[80%] ${mine ? 'self-end' : 'self-start'}`}>
      <View
        className={`flex-row items-end gap-2 rounded-[16px] px-3.5 py-2.5 ${
          mine ? 'bg-primary-600' : 'bg-ink-100'
        }`}
      >
        <Text className={`shrink font-sans text-sm ${mine ? 'text-ink-50' : 'text-ink-900'}`}>
          {message.body}
        </Text>

        <View className="flex-row items-center gap-1 pb-0.5">
          <Text className={`font-sans text-2xs ${mine ? 'text-ink-300' : 'text-ink-500'}`}>
            {format(new Date(message.createdAt), 'h:mma')}
          </Text>
          {mine ? (
            message.readAt ? (
              <CheckCheck size={12} color={sampled.canvas} />
            ) : (
              <Check size={12} color={sampled.border} />
            )
          ) : null}
        </View>
      </View>
    </View>
  );
}
