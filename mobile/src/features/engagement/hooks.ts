import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type {
  AppNotification,
  AuditState,
  CoupleLink,
  DiscoveryMode,
  Insight,
  KarmaEvent,
  Prompt,
  SubscriptionState,
} from '@/types/api';

// --- Prompts ---------------------------------------------------------------

export function usePromptCatalogue() {
  return useQuery({
    queryKey: queryKeys.prompts,
    queryFn: async () => {
      const res = await api.get<{ prompts: Prompt[] }>('/prompts');
      return res.data.prompts;
    },
    // Seeded server-side and effectively static.
    staleTime: 60 * 60_000,
  });
}

// --- Starter audit ---------------------------------------------------------

export function useAudit() {
  return useQuery({
    queryKey: queryKeys.audit,
    queryFn: async () => {
      const res = await api.get<AuditState>('/audit');
      return res.data;
    },
  });
}

export function useAnswerAudit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (answers: { questionId: string; optionId: string }[]) => {
      const res = await api.post<{ complete: boolean; answered: number; total: number }>(
        '/audit',
        { answers },
      );
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.audit });
      // Finishing the audit pays karma and changes every compatibility score.
      void qc.invalidateQueries({ queryKey: queryKeys.karma });
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

// --- Karma -----------------------------------------------------------------

export function useKarma() {
  return useQuery({
    queryKey: queryKeys.karma,
    queryFn: async () => {
      const res = await api.get<{ balance: number; events: KarmaEvent[] }>('/karma');
      return res.data;
    },
  });
}

// --- Subscription ----------------------------------------------------------

export function useSubscription() {
  return useQuery({
    queryKey: queryKeys.subscription,
    queryFn: async () => {
      const res = await api.get<SubscriptionState>('/subscription');
      return res.data;
    },
  });
}

/**
 * Grants a tier. No payment is taken — the server records the entitlement and a
 * store receipt would be validated there once billing exists.
 */
export function useSubscribe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tier: 'PLUS' | 'PREMIUM') => {
      const res = await api.post<SubscriptionState>('/subscription', { tier });
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.subscription });
      // Entitlements gate the deck's lens and filters.
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

export function useCancelSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete('/subscription');
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.subscription });
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

// --- Couple mode -----------------------------------------------------------

export function useCoupleLink() {
  return useQuery({
    queryKey: queryKeys.couple,
    queryFn: async () => {
      const res = await api.get<{ link: CoupleLink | null }>('/couple');
      return res.data.link;
    },
  });
}

export function useCoupleInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<{ link: CoupleLink }>('/couple/invite');
      return res.data.link;
    },
    onSuccess: (link) => qc.setQueryData(queryKeys.couple, link),
  });
}

export function useCoupleAccept() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (inviteCode: string) => {
      const res = await api.post<{ link: CoupleLink }>('/couple/accept', { inviteCode });
      return res.data.link;
    },
    onSuccess: (link) => qc.setQueryData(queryKeys.couple, link),
  });
}

export function useEndCouple() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete('/couple');
    },
    onSuccess: () => qc.setQueryData(queryKeys.couple, null),
  });
}

// --- Notifications ---------------------------------------------------------

export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: async () => {
      const res = await api.get<{ notifications: AppNotification[]; unreadCount: number }>(
        '/notifications',
      );
      return res.data;
    },
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id?: string) => {
      const res = await api.post<{ markedRead: number }>(
        id ? `/notifications/${id}/read` : '/notifications/read',
      );
      return res.data.markedRead;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

// --- Match insight ---------------------------------------------------------

/**
 * Returns null rather than throwing when the plan does not include Insight, so
 * the screen can render the locked state instead of an error.
 */
export function useInsight(matchId: string, mode?: DiscoveryMode) {
  return useQuery({
    queryKey: [...queryKeys.insight(matchId), mode ?? 'TERRA'],
    queryFn: async () => {
      try {
        const res = await api.get<{ insight: Insight }>(`/insights/${matchId}`, {
          params: mode ? { mode } : undefined,
        });
        return { insight: res.data.insight, locked: false as const };
      } catch (err) {
        const code = (err as { response?: { data?: { error?: { code?: string } } } }).response?.data
          ?.error?.code;
        if (code === 'INSIGHT_LOCKED') return { insight: null, locked: true as const };
        throw err;
      }
    },
    enabled: Boolean(matchId),
  });
}
