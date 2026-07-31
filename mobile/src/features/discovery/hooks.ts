import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type { DeckCard, LikeReceived, SwipeAction, SwipeResult } from '@/types/api';

export function useDeck(limit = 10) {
  return useQuery({
    queryKey: [...queryKeys.deck, limit],
    queryFn: async () => {
      const res = await api.get<{ cards: DeckCard[] }>('/discovery/deck', { params: { limit } });
      return res.data.cards;
    },
    // The deck is inherently volatile; always refetch on mount.
    staleTime: 0,
  });
}

export function useSwipe() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: { targetUserId: string; action: SwipeAction }) => {
      const res = await api.post<SwipeResult>('/discovery/swipe', input);
      return res.data;
    },
    // Drop the card locally straight away — waiting for a round trip makes the
    // gesture feel broken.
    onMutate: ({ targetUserId }) => {
      const snapshots = qc
        .getQueryCache()
        .findAll({ queryKey: queryKeys.deck })
        .map((q) => [q.queryKey, qc.getQueryData<DeckCard[]>(q.queryKey)] as const);

      for (const [key, cards] of snapshots) {
        if (cards) {
          qc.setQueryData(
            key,
            cards.filter((c) => c.userId !== targetUserId),
          );
        }
      }

      return { snapshots };
    },
    onError: (_err, _input, context) => {
      for (const [key, cards] of context?.snapshots ?? []) {
        qc.setQueryData(key, cards);
      }
    },
    onSuccess: (result) => {
      if (result.matched) {
        void qc.invalidateQueries({ queryKey: queryKeys.matches });
      }
      void qc.invalidateQueries({ queryKey: queryKeys.likes });
    },
  });
}

export function useLikesReceived(limit = 30) {
  return useQuery({
    queryKey: [...queryKeys.likes, limit],
    queryFn: async () => {
      const res = await api.get<{ likes: LikeReceived[] }>('/discovery/likes', { params: { limit } });
      return res.data.likes;
    },
  });
}
