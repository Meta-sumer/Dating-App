import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type { MatchSummary, Message } from '@/types/api';

export function useMatches() {
  return useQuery({
    queryKey: queryKeys.matches,
    queryFn: async () => {
      const res = await api.get<{ matches: MatchSummary[] }>('/matches');
      return res.data.matches;
    },
  });
}

export function useMessages(matchId: string) {
  return useQuery({
    queryKey: queryKeys.messages(matchId),
    queryFn: async () => {
      const res = await api.get<{ messages: Message[]; nextCursor: string | null }>(
        `/matches/${matchId}/messages`,
      );
      return res.data;
    },
    enabled: Boolean(matchId),
  });
}

/** Shared cache write so a text and a media send land the same way. */
function useAppendMessage(matchId: string) {
  const qc = useQueryClient();

  return (message: Message) => {
    qc.setQueryData<{ messages: Message[]; nextCursor: string | null }>(
      queryKeys.messages(matchId),
      (prev) => {
        if (!prev) return { messages: [message], nextCursor: null };
        // We are in our own match room, so `message:new` echoes this message
        // back to us. When that echo wins the race against the POST response,
        // the socket handler has already appended it — appending again gives
        // two children with the same key and React drops one.
        if (prev.messages.some((m) => m.id === message.id)) return prev;
        return { ...prev, messages: [...prev.messages, message] };
      },
    );
    void qc.invalidateQueries({ queryKey: queryKeys.matches });
  };
}

export interface MediaMessageInput {
  uri: string;
  /** `image/jpeg`, `audio/m4a` — the server decides IMAGE vs AUDIO from this. */
  mimeType: string;
  name: string;
  durationMs?: number;
}

/**
 * Photo or voice note. Multipart rather than JSON, so it needs its own endpoint
 * and cannot reuse the text mutation.
 */
export function useSendMediaMessage(matchId: string) {
  const append = useAppendMessage(matchId);

  return useMutation({
    mutationFn: async (input: MediaMessageInput) => {
      const form = new FormData();
      // RN's FormData takes this shape for a file; it is not a browser File.
      form.append('file', {
        uri: input.uri,
        name: input.name,
        type: input.mimeType,
      } as unknown as Blob);
      if (input.durationMs !== undefined) form.append('durationMs', String(input.durationMs));

      const res = await api.post<{ message: Message }>(
        `/matches/${matchId}/messages/media`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return res.data.message;
    },
    onSuccess: append,
  });
}

export function useSendMessage(matchId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (body: string) => {
      const res = await api.post<{ message: Message }>(`/matches/${matchId}/messages`, { body });
      return res.data.message;
    },
    onSuccess: (message) => {
      // Append rather than refetch so the thread does not flash.
      qc.setQueryData<{ messages: Message[]; nextCursor: string | null }>(
        queryKeys.messages(matchId),
        (prev) => {
          if (!prev) return { messages: [message], nextCursor: null };
          // We are in our own match room, so `message:new` echoes this message
          // back to us. When that echo wins the race against this POST response,
          // the socket handler has already appended it — appending again gives
          // two children with the same key and React drops one.
          if (prev.messages.some((m) => m.id === message.id)) return prev;
          return { ...prev, messages: [...prev.messages, message] };
        },
      );
      void qc.invalidateQueries({ queryKey: queryKeys.matches });
    },
  });
}

export function useMarkRead(matchId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await api.post<{ markedRead: number }>(`/matches/${matchId}/read`);
      return res.data.markedRead;
    },
    onSuccess: (count) => {
      if (count > 0) void qc.invalidateQueries({ queryKey: queryKeys.matches });
    },
  });
}

export function useUnmatch() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (matchId: string) => {
      await api.delete(`/matches/${matchId}`);
      return matchId;
    },
    onSuccess: (matchId) => {
      qc.setQueryData<MatchSummary[]>(queryKeys.matches, (prev) =>
        prev?.filter((m) => m.id !== matchId),
      );
      qc.removeQueries({ queryKey: queryKeys.messages(matchId) });
    },
  });
}
