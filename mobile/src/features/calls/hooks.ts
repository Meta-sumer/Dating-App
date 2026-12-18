import { useMutation, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type { Call, CallGrant, CallKind } from '@/types/api';

interface CallResponse {
  call: Call;
  grant: CallGrant;
}

/** Rings the other person in a match. The server picks the callee, not us. */
export function useStartCall() {
  return useMutation({
    mutationFn: async (input: { matchId: string; kind: CallKind }) => {
      const res = await api.post<CallResponse>('/calls', input);
      return res.data;
    },
  });
}

export function useAcceptCall() {
  return useMutation({
    mutationFn: async (callId: string) => {
      const res = await api.post<CallResponse>(`/calls/${callId}/accept`);
      return res.data;
    },
  });
}

/**
 * Ends a call from any live state.
 *
 * `decline` and `hangup` hit different endpoints because the server records
 * them differently — "Call declined" and "Missed call" are not the same thing
 * to the person who was rung.
 */
export function useEndCall() {
  return useMutation({
    mutationFn: async ({ callId, decline }: { callId: string; decline?: boolean }) => {
      const res = await api.post<{ call: Call }>(
        `/calls/${callId}/${decline ? 'decline' : 'end'}`,
      );
      return res.data.call;
    },
  });
}

/** Call history for one match — the chat timeline's call rows. */
export function useCallHistory(matchId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.calls(matchId),
    enabled,
    queryFn: async () => {
      const res = await api.get<{ calls: Call[] }>('/calls', { params: { matchId } });
      return res.data.calls;
    },
  });
}
