import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

export interface BlockedUser {
  createdAt: string;
  blocked: {
    id: string;
    profile: { displayName: string; photos: { url: string }[] } | null;
  };
}

export function useBlocks() {
  return useQuery({
    queryKey: queryKeys.blocks,
    queryFn: async () => {
      const res = await api.get<{ blocks: BlockedUser[] }>('/safety/blocks');
      return res.data.blocks;
    },
  });
}

export function useUnblock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (targetUserId: string) => {
      await api.delete(`/safety/block/${targetUserId}`);
      return targetUserId;
    },
    onSuccess: (targetUserId) => {
      qc.setQueryData<BlockedUser[]>(queryKeys.blocks, (prev) =>
        prev?.filter((b) => b.blocked.id !== targetUserId),
      );
      // Unblocking makes them eligible for the deck again.
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

export function useBlock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (targetUserId: string) => {
      await api.post('/safety/block', { targetUserId });
    },
    onSuccess: () => {
      // Blocking also unmatches server-side, so both lists are stale.
      void qc.invalidateQueries({ queryKey: queryKeys.blocks });
      void qc.invalidateQueries({ queryKey: queryKeys.matches });
      void qc.invalidateQueries({ queryKey: queryKeys.deck });
    },
  });
}

export function useReport() {
  return useMutation({
    mutationFn: async (input: { reportedUserId: string; reason: string; details?: string }) => {
      await api.post('/safety/report', input);
    },
  });
}
