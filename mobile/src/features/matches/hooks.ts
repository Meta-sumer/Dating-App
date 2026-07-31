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
        (prev) =>
          prev
            ? { ...prev, messages: [...prev.messages, message] }
            : { messages: [message], nextCursor: null },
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
