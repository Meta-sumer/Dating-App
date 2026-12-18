import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type {
  AppNotification,
  AuditState,
  CoupleLink,
  DiscoveryMode,
  Insight,
  KarmaState,
  PartnerDetailsInput,
  Prompt,
  UnlockKind,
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
      const res = await api.get<KarmaState>('/karma');
      return res.data;
    },
  });
}

/** Spends Karma to unlock something. Idempotent server-side — a repeat costs nothing. */
export function useUnlockWithKarma() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { kind: UnlockKind; subjectId?: string }) => {
      const res = await api.post<{ charged: boolean; cost: number; balance: number }>(
        '/karma/unlock',
        input,
      );
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.karma });
      // Whatever was just unlocked is now readable.
      void qc.invalidateQueries({ queryKey: ['insights'] });
      // Recent Interest is served pre-stripped, so the list has to be refetched
      // to receive the identities the unlock just paid for.
      void qc.invalidateQueries({ queryKey: queryKeys.likes });
    },
  });
}

export function useBuyKarmaPack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string) => {
      const res = await api.post<{ balance: number }>('/karma/packs', { packId });
      return res.data;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.karma }),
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
 * Grants NÉHO Beyond for the chosen billing period. No payment is taken — the
 * server records the entitlement and a store receipt would be validated there
 * once billing exists.
 */
export function useSubscribe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (planId: string) => {
      const res = await api.post<SubscriptionState>('/subscription', { planId });
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.subscription });
      // Entitlements gate the deck's lens and filters.
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

/**
 * "Restore Purchase". With no store to restore from, this re-reads what the
 * account already holds — which is what the user actually wants to know.
 */
export function useRestorePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<SubscriptionState>('/subscription/restore');
      return res.data;
    },
    onSuccess: (state) => qc.setQueryData(queryKeys.subscription, state),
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

export function useSetPartnerDetails() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PartnerDetailsInput) => {
      const res = await api.put<{ link: CoupleLink | null }>('/couple/partner', input);
      return res.data.link;
    },
    onSuccess: (link) => {
      qc.setQueryData(queryKeys.couple, link);
      // The partner's chart feeds compatibility, so anything scored is stale.
      void qc.invalidateQueries({ queryKey: ['insights'] });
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
