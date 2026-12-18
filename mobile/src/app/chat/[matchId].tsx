import { format, isToday, isYesterday } from 'date-fns';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BellOff,
  Check,
  CheckCheck,
  ChevronLeft,
  Phone,
  Video,
  EllipsisVertical,
  Mic,
  Paperclip,
  Search,
  Send,
  SmilePlus,
  Sparkles,
  X,
} from 'lucide-react-native';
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

import { ChatMenu } from '@/components/chat/chat-menu';
import { EmojiPicker } from '@/components/chat/emoji-picker';
import { ReportSheet } from '@/components/chat/report-sheet';
import { VoiceBubble } from '@/components/chat/voice-bubble';
import { Avatar } from '@/components/ui/avatar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Txt } from '@/components/ui/text';
import {
  useMarkRead,
  useMatches,
  useMessages,
  useSendMediaMessage,
  useSendMessage,
  useUnmatch,
} from '@/features/matches/hooks';
import { useMutedMatches } from '@/features/matches/muted';
import { useCallHistory } from '@/features/calls/hooks';
import { useCalls } from '@/features/calls/provider';
import { usePresence } from '@/features/realtime/presence';
import { useRealtime } from '@/features/realtime/provider';
import { useBlock } from '@/features/safety/hooks';
import { resolveMediaUrl, toApiError } from '@/lib/api';
import { getSocket, joinMatch, leaveMatch, sendTyping } from '@/lib/socket';
import { sampled } from '@/theme/tokens';
import type { Call, Message } from '@/types/api';

/**
 * Openers for a thread with nothing in it yet (design: "Start something
 * meaningful"). Tapping one loads it into the composer rather than sending it —
 * the point is to give the user something to edit, not to post on their behalf.
 */
/**
 * Words for a compatibility score. Null stays absent rather than becoming
 * "Low match" — no score means not enough answered, which is not the same as a
 * poor one, and the header should not imply otherwise.
 */
function strengthLabel(score: number | null): string | null {
  if (score === null) return null;
  if (score >= 85) return 'Strong match';
  if (score >= 65) return 'Good match';
  return 'Growing match';
}

const OPENERS = [
  "What's something you're passionate about?",
  'What makes a perfect weekend for you?',
  "What's a memory that always makes you smile?",
  'If you could travel anywhere right now, where would it be?',
];

type Row =
  | { kind: 'message'; message: Message }
  | { kind: 'call'; call: Call }
  | { kind: 'day'; label: string; key: string };

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'd MMM yyyy');
}

/**
 * Merges messages and calls into one chronological thread, with day separators.
 *
 * Calls belong in the timeline rather than in a separate list: a missed call is
 * part of the conversation, and reading it out of order would misrepresent who
 * reached out when.
 */
function buildTimeline(messages: Message[], calls: Call[]): Row[] {
  const items: { at: string; id: string; row: Row }[] = [
    ...messages.map((message) => ({
      at: message.createdAt,
      id: message.id,
      row: { kind: 'message' as const, message },
    })),
    ...calls.map((call) => ({
      at: call.createdAt,
      id: call.id,
      row: { kind: 'call' as const, call },
    })),
  ].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

  const rows: Row[] = [];
  let lastDay = '';

  for (const item of items) {
    const day = dayLabel(item.at);
    if (day !== lastDay) {
      rows.push({ kind: 'day', label: day, key: `day-${day}-${item.id}` });
      lastDay = day;
    }
    rows.push(item.row);
  }

  return rows;
}

/** How long the call lasted, as the timeline shows it. */
function callDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * What a finished call reads as, from this user's side.
 *
 * The same row says different things to each participant — "Call declined" to
 * the person who was refused, "You declined" to the one who refused — so the
 * label is built from the viewer's perspective rather than stored.
 */
function callLabel(call: Call, mine: boolean): string {
  const kind = call.kind === 'VIDEO' ? 'Video call' : 'Voice call';

  switch (call.status) {
    case 'ENDED':
      return call.durationSec === null ? kind : `${kind} · ${callDuration(call.durationSec)}`;
    case 'DECLINED':
      return mine ? 'Call declined' : 'You declined';
    case 'MISSED':
      return mine ? 'No answer' : `Missed ${kind.toLowerCase()}`;
    case 'CANCELLED':
      // The caller gave up first, so to the other side nothing was answered.
      return mine ? 'You cancelled' : `Missed ${kind.toLowerCase()}`;
    default:
      return kind;
  }
}

export default function ChatScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();

  const { data, isLoading } = useMessages(matchId);
  const { data: matches } = useMatches();
  const send = useSendMessage(matchId);
  const markRead = useMarkRead(matchId);

  const unmatch = useUnmatch();
  const block = useBlock();
  const sendMedia = useSendMediaMessage(matchId);
  const { isMuted, toggle: toggleMute } = useMutedMatches();

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [recorderError, setRecorderError] = useState<string>();
  const recordingStartedAt = useRef(0);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const { connected } = useRealtime();
  const [draft, setDraft] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const listRef = useRef<FlatList<Row>>(null);
  const typingStopRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // One at a time: the menu closes before any of these opens.
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'delete' | 'block'>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [needle, setNeedle] = useState('');

  const match = matches?.find((m) => m.id === matchId);
  const otherUserId = match?.otherUser.userId;
  const otherName = match?.otherUser.displayName ?? 'this person';
  const { start: startCall, supported: callsSupported } = useCalls();
  const online = usePresence(otherUserId, match?.otherUser.isOnline ?? false);
  const { data: callHistory } = useCallHistory(matchId);
  const messages = useMemo(() => data?.messages ?? [], [data]);

  // "Find in chat" filters the thread in place. Day separators are rebuilt from
  // whatever survives, so a filtered view never shows a date with nothing under it.
  const visible = useMemo(() => {
    const q = needle.trim().toLowerCase();
    if (!finding || !q) return messages;
    return messages.filter((m) => m.body.toLowerCase().includes(q));
  }, [messages, finding, needle]);

  // Calls are hidden while filtering: they carry no text, so every one of them
  // would be a false negative in a search for words.
  const rows = useMemo(
    () => buildTimeline(visible, finding && needle.trim() ? [] : (callHistory ?? [])),
    [visible, callHistory, finding, needle],
  );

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

  async function onAttachPhoto() {
    setRecorderError(undefined);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets[0]) return;

    const asset = picked.assets[0];
    try {
      await sendMedia.mutateAsync({
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'image/jpeg',
        name: asset.fileName ?? 'photo.jpg',
      });
    } catch (err) {
      setRecorderError(toApiError(err).message);
    }
  }

  /**
   * Tap to start, tap again to send. Held-to-record would need a gesture that
   * survives the keyboard being open, and a stray release would lose the clip.
   */
  async function onToggleRecording() {
    setRecorderError(undefined);

    if (recording) {
      setRecording(false);
      try {
        await recorder.stop();
        const uri = recorder.uri;
        if (!uri) return;

        await sendMedia.mutateAsync({
          uri,
          mimeType: 'audio/m4a',
          name: 'voice.m4a',
          durationMs: Date.now() - recordingStartedAt.current,
        });
      } catch (err) {
        setRecorderError(toApiError(err).message);
      }
      return;
    }

    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setRecorderError('Microphone access is needed to record a voice message.');
      return;
    }

    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordingStartedAt.current = Date.now();
      setRecording(true);
    } catch (err) {
      setRecorderError(toApiError(err).message);
    }
  }

  /**
   * Delete chat and Block both end the match server-side, so both leave the
   * thread — staying on a screen whose match no longer exists would just show
   * an empty header and fail every send.
   */
  async function onConfirmDestructive() {
    try {
      if (confirm === 'delete') {
        await unmatch.mutateAsync(matchId);
      } else if (confirm === 'block') {
        if (!otherUserId) return;
        await block.mutateAsync(otherUserId);
      }
      setConfirm(null);
      router.back();
    } catch {
      setConfirm(null);
      setNotice('That did not go through. Please try again.');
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
          <View className="flex-row items-center gap-1.5">
            <Text className="font-body-semibold text-sm text-ink-900">
              {match?.otherUser.displayName ?? 'Chat'}
            </Text>
            {isMuted(matchId) ? <BellOff size={12} color={sampled.textMuted} /> : null}
          </View>
          {/* The design reads "Strong match • Online". Both halves are real now:
              the score comes from the same scorer as the deck, and presence is
              a live socket signal, so it falls back to last-seen the moment the
              other side actually disconnects. */}
          <View className="flex-row items-center gap-1.5">
            {online ? <View className="h-1.5 w-1.5 rounded-full bg-success" /> : null}
            <Text className="font-sans text-2xs text-ink-500">
              {[
                strengthLabel(match?.otherUser.matchScore ?? null),
                online
                  ? 'Online'
                  : match?.otherUser.lastActiveAt
                    ? `Active ${format(new Date(match.otherUser.lastActiveAt), 'd MMM, h:mm a')}`
                    : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </Text>
          </View>
        </View>

        {/* Hidden rather than disabled where calling is off: a permanently dead
            button in the header reads as breakage, not as a missing feature. */}
        {callsSupported ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voice call"
              onPress={() => void startCall(matchId, 'VOICE')}
              className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
            >
              <Phone size={18} color={sampled.textPrimary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Video call"
              onPress={() => void startCall(matchId, 'VIDEO')}
              className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
            >
              <Video size={18} color={sampled.textPrimary} />
            </Pressable>
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Match insight"
          onPress={() => router.push(`/insight/${matchId}`)}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <Sparkles size={18} color={sampled.textPrimary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More options"
          onPress={() => setMenuOpen(true)}
          className="h-9 w-9 items-center justify-center rounded-md border border-ink-300"
        >
          <EllipsisVertical size={18} color={sampled.textPrimary} />
        </Pressable>
      </View>

      {finding ? (
        <View className="flex-row items-center gap-2 border-b border-ink-200 px-5 py-2">
          <Search size={16} color={sampled.textMuted} />
          <TextInput
            value={needle}
            onChangeText={setNeedle}
            autoFocus
            placeholder="Find in chat"
            placeholderTextColor={sampled.textMuted}
            className="flex-1 font-sans text-sm text-ink-900"
          />
          <Text className="font-sans text-2xs text-ink-500">
            {needle.trim() ? `${visible.length}` : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close search"
            onPress={() => {
              setFinding(false);
              setNeedle('');
            }}
            hitSlop={8}
          >
            <X size={16} color={sampled.textPrimary} />
          </Pressable>
        </View>
      ) : null}

      {notice ? (
        <Pressable onPress={() => setNotice(null)} className="bg-ink-100 px-5 py-2">
          <Text className="font-sans text-xs text-ink-900">{notice}</Text>
        </Pressable>
      ) : null}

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
            keyExtractor={(r) =>
              r.kind === 'day' ? r.key : r.kind === 'call' ? r.call.id : r.message.id
            }
            contentContainerClassName="gap-2 px-5 py-4"
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              finding && needle.trim() ? (
                <View className="items-center py-16">
                  <Txt variant="body" className="text-center">
                    No messages match “{needle.trim()}”.
                  </Txt>
                </View>
              ) : (
                <Openers onPick={(text) => setDraft(text)} />
              )
            }
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View className="items-center py-2">
                  <View className="rounded-full bg-ink-100 px-3 py-1">
                    <Text className="font-sans text-2xs text-ink-500">{item.label}</Text>
                  </View>
                </View>
              ) : item.kind === 'call' ? (
                <CallRow call={item.call} mine={item.call.callerId !== otherUserId} />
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

        {recorderError ? (
          <Txt variant="caption" className="px-5 pb-1 text-danger">
            {recorderError}
          </Txt>
        ) : null}

        <View className="flex-row items-center gap-2 px-5 pb-2 pt-1">
          <View className="flex-1 flex-row items-center gap-2 rounded-full bg-ink-100 px-3 py-2.5">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Emoji"
              onPress={() => setEmojiOpen(true)}
              hitSlop={6}
            >
              <SmilePlus size={20} color={sampled.textMuted} />
            </Pressable>

            <TextInput
              value={draft}
              onChangeText={onDraftChange}
              placeholder={recording ? 'Recording…' : 'Message'}
              placeholderTextColor={sampled.textMuted}
              editable={!recording}
              multiline
              maxLength={2000}
              className="flex-1 font-sans text-sm text-ink-900"
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Attach a photo"
              onPress={() => void onAttachPhoto()}
              disabled={sendMedia.isPending || recording}
              hitSlop={6}
            >
              <Paperclip size={19} color={sampled.textMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={recording ? 'Stop recording' : 'Record a voice message'}
              onPress={() => void onToggleRecording()}
              disabled={sendMedia.isPending}
              hitSlop={6}
            >
              <Mic size={19} color={recording ? sampled.error : sampled.textMuted} />
            </Pressable>
          </View>

          {/* Send only appears for typed text — a photo or voice note posts as
              soon as it is chosen or the recording stops. */}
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

        <EmojiPicker
          visible={emojiOpen}
          onPick={(emoji) => onDraftChange(draft + emoji)}
          onClose={() => setEmojiOpen(false)}
        />
      </KeyboardAvoidingView>

      <ChatMenu
        visible={menuOpen}
        muted={isMuted(matchId)}
        onClose={() => setMenuOpen(false)}
        onSeeProfile={() => {
          setMenuOpen(false);
          if (otherUserId) router.push(`/profile/${otherUserId}`);
        }}
        onToggleMute={() => {
          setMenuOpen(false);
          void toggleMute(matchId).then((nowMuted) =>
            setNotice(nowMuted ? `Muted ${otherName}.` : `Unmuted ${otherName}.`),
          );
        }}
        onFindInChat={() => {
          setMenuOpen(false);
          setFinding(true);
        }}
        onReport={() => {
          setMenuOpen(false);
          setReportOpen(true);
        }}
        onDelete={() => {
          setMenuOpen(false);
          setConfirm('delete');
        }}
        onBlock={() => {
          setMenuOpen(false);
          setConfirm('block');
        }}
      />

      <ConfirmDialog
        visible={confirm === 'delete'}
        title="Delete this chat?"
        body="You won't be able to recover your messages."
        confirmLabel="Delete"
        loading={unmatch.isPending}
        onConfirm={() => void onConfirmDestructive()}
        onCancel={() => setConfirm(null)}
      />

      <ConfirmDialog
        visible={confirm === 'block'}
        title={`Block ${otherName}?`}
        body="They won't be able to message or see your profile."
        confirmLabel="Yes, Block"
        loading={block.isPending}
        onConfirm={() => void onConfirmDestructive()}
        onCancel={() => setConfirm(null)}
      />

      {otherUserId ? (
        <ReportSheet
          visible={reportOpen}
          reportedUserId={otherUserId}
          onClose={() => setReportOpen(false)}
          onSubmitted={() => {
            setReportOpen(false);
            setNotice('Thanks — our team will review this report.');
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** The design's "Start something meaningful" card stack for an empty thread. */
/**
 * A call in the thread. Centred and unbubbled, because it is a record of
 * something that happened rather than something either side said.
 */
function CallRow({ call, mine }: { call: Call; mine: boolean }) {
  const missed = call.status === 'MISSED' || call.status === 'DECLINED';
  const Icon = call.kind === 'VIDEO' ? Video : Phone;

  return (
    <View className="items-center py-1">
      <View className="flex-row items-center gap-2 rounded-full bg-ink-100 px-3 py-1.5">
        <Icon size={12} color={missed ? sampled.error : sampled.textMuted} />
        <Text className={`font-sans text-2xs ${missed ? 'text-danger' : 'text-ink-500'}`}>
          {callLabel(call, mine)}
        </Text>
        <Text className="font-sans text-2xs text-ink-500">
          {format(new Date(call.createdAt), 'h:mm a')}
        </Text>
      </View>
    </View>
  );
}

function Openers({ onPick }: { onPick: (text: string) => void }) {
  return (
    <View className="gap-3 py-10">
      <Txt variant="heading" className="text-center text-xl">
        Start something meaningful
      </Txt>
      <Txt variant="body" className="pb-2 text-center">
        Choose a prompt or say something real
      </Txt>

      {OPENERS.map((text) => (
        <Pressable
          key={text}
          accessibilityRole="button"
          onPress={() => onPick(text)}
          className="flex-row items-center gap-3 rounded-2xl border border-ink-200 px-4 py-4 active:bg-ink-100"
        >
          <Text className="flex-1 font-sans text-sm text-ink-900">{text}</Text>
          <ChevronLeft size={16} color={sampled.textMuted} style={{ transform: [{ scaleX: -1 }] }} />
        </Pressable>
      ))}

      <Txt variant="caption" className="pt-2 text-center">
        Be curious, kind and authentic. ♡
      </Txt>
    </View>
  );
}

/** Mine are filled near-black on the right; theirs are light grey on the left. */
function Bubble({ message }: { message: Message }) {
  const mine = message.isMine;

  return (
    <View className={`max-w-[80%] ${mine ? 'self-end' : 'self-start'}`}>
      <View
        className={`gap-1.5 rounded-[16px] px-3.5 py-2.5 ${
          mine ? 'bg-primary-600' : 'bg-ink-100'
        } ${message.kind === 'IMAGE' ? 'p-1.5' : ''}`}
      >
        {message.kind === 'IMAGE' && message.mediaUrl ? (
          <Image
            source={{ uri: resolveMediaUrl(message.mediaUrl) }}
            style={{ width: 220, height: 280, borderRadius: 12 }}
            contentFit="cover"
            transition={150}
          />
        ) : message.kind === 'AUDIO' && message.mediaUrl ? (
          <VoiceBubble url={message.mediaUrl} durationMs={message.mediaDurationMs} mine={mine} />
        ) : null}

        <View className="flex-row items-end gap-2">
          {message.body ? (
            <Text className={`shrink font-sans text-sm ${mine ? 'text-ink-50' : 'text-ink-900'}`}>
              {message.body}
            </Text>
          ) : null}

          <View className="ml-auto flex-row items-center gap-1 pb-0.5">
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
    </View>
  );
}
