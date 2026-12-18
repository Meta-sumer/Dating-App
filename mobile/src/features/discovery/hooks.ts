import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type {
  DailyBatch,
  DailyUnlockResult,
  DeckCard,
  LikeReceived,
  RecentInterestWindow,
  SwipeAction,
  SwipeResult,
} from '@/types/api';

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
      const res = await api.get<{ likes: LikeReceived[]; window: RecentInterestWindow }>(
        '/discovery/likes',
        { params: { limit } },
      );
      return res.data;
    },
  });
}

/**
 * "Your Daily 10". The batch is fixed for the day, so unlike the deck this is
 * worth caching; it is invalidated by an unlock and by the countdown running out.
 */
export function useDailyBatch() {
  return useQuery({
    queryKey: queryKeys.daily,
    queryFn: async () => {
      const res = await api.get<DailyBatch>('/discovery/daily');
      return res.data;
    },
  });
}

export function useUnlockDailyPick() {
  const qc = useQueryClient();

  return useMutation({
    // By position, not by user id: a locked slot does not tell the client who
    // is behind it, which is the whole point of it being locked.
    mutationFn: async (position: number) => {
      const res = await api.post<DailyUnlockResult>(`/discovery/daily/${position}/unlock`);
      return res.data;
    },
    onSuccess: (result) => {
      // Drop the revealed card straight into the cached batch rather than
      // refetching: the response already contains it, and a refetch would make
      // the card the user just paid for flash away and back.
      qc.setQueryData<DailyBatch>(queryKeys.daily, (batch) =>
        batch
          ? {
              ...batch,
              picks: batch.picks.map((p) => (p.position === result.pick.position ? result.pick : p)),
              revealedCount: batch.revealedCount + (result.charged ? 1 : 0),
            }
          : batch,
      );
      void qc.invalidateQueries({ queryKey: queryKeys.karma });
    },
  });
}
