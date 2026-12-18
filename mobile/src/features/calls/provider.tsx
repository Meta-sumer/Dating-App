import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAcceptCall, useEndCall, useStartCall } from '@/features/calls/hooks';
import { callsSupported } from '@/features/calls/media';
import { useRealtime } from '@/features/realtime/provider';
import { queryKeys } from '@/lib/query-client';
import { getSocket } from '@/lib/socket';
import type { Call, CallGrant, CallKind, IncomingCall } from '@/types/api';

/** The call this device is currently in, with the credentials to carry it. */
export interface ActiveCall {
  call: Call;
  grant: CallGrant;
  /** True for the side that placed it — it hears ringback, not a ringtone. */
  outgoing: boolean;
}

interface CallState {
  incoming: IncomingCall | null;
  active: ActiveCall | null;
  /** False in Expo Go and in builds without LiveKit credentials. */
  supported: boolean;
  start(matchId: string, kind: CallKind): Promise<void>;
  accept(): Promise<void>;
  decline(): Promise<void>;
  hangUp(): Promise<void>;
  /** The last error, for the screen to show. Cleared on the next attempt. */
  error: string | null;
}

const Ctx = createContext<CallState>({
  incoming: null,
  active: null,
  supported: false,
  start: async () => {},
  accept: async () => {},
  decline: async () => {},
  hangUp: async () => {},
  error: null,
});

/**
 * Holds the one call this device can be in.
 *
 * Lives above the router because a call can arrive on any screen, and the
 * incoming banner has to outlive whatever the user was looking at. Only call
 * *state* lives here — the media transport is behind `media.ts`, which the
 * in-call screen owns, so this file never touches native code.
 */
export function CallProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { connected } = useRealtime();
  const qc = useQueryClient();

  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [active, setActive] = useState<ActiveCall | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startCall = useStartCall();
  const acceptCall = useAcceptCall();
  const endCall = useEndCall();

  // Read inside socket handlers, which are attached once and would otherwise
  // close over a stale value.
  const incomingRef = useRef(incoming);
  const activeRef = useRef(active);
  incomingRef.current = incoming;
  activeRef.current = active;

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const onIncoming = (payload: IncomingCall) => {
      // Already busy: the server allows one live call per match, but a second
      // match can still ring. Refusing here keeps the UI to one call at a time.
      if (activeRef.current || incomingRef.current) {
        void endCall.mutateAsync({ callId: payload.call.id, decline: true }).catch(() => {});
        return;
      }
      setIncoming(payload);
    };

    const onEnded = ({ call }: { call: Call }) => {
      if (incomingRef.current?.call.id === call.id) setIncoming(null);
      if (activeRef.current?.call.id === call.id) setActive(null);
      // The thread shows calls inline, so a missed or declined one has to
      // appear there without waiting for the screen to be reopened.
      void qc.invalidateQueries({ queryKey: queryKeys.calls(call.matchId) });
    };

    const onAccepted = ({ call }: { call: Call }) => {
      // The caller learns the callee picked up; the room is already joined, so
      // this only moves the screen out of its ringing state.
      if (activeRef.current?.call.id === call.id) {
        setActive((prev) => (prev ? { ...prev, call } : prev));
      }
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:ended', onEnded);
    socket.on('call:accepted', onAccepted);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:ended', onEnded);
      socket.off('call:accepted', onAccepted);
    };
  }, [connected, endCall, qc]);

  const start = useCallback(
    async (matchId: string, kind: CallKind) => {
      setError(null);
      try {
        const { call, grant } = await startCall.mutateAsync({ matchId, kind });
        setActive({ call, grant, outgoing: true });
        void qc.invalidateQueries({ queryKey: queryKeys.calls(matchId) });
        router.push({ pathname: '/call/[callId]', params: { callId: call.id } });
      } catch (err) {
        setError(messageFor(err));
      }
    },
    [router, startCall, qc],
  );

  const accept = useCallback(async () => {
    const ringing = incomingRef.current;
    if (!ringing) return;

    setError(null);
    setIncoming(null);

    try {
      const { call, grant } = await acceptCall.mutateAsync(ringing.call.id);
      setActive({ call, grant, outgoing: false });
      router.push({ pathname: '/call/[callId]', params: { callId: call.id } });
    } catch (err) {
      setError(messageFor(err));
    }
  }, [acceptCall, router]);

  const decline = useCallback(async () => {
    const ringing = incomingRef.current;
    if (!ringing) return;

    setIncoming(null);
    await endCall.mutateAsync({ callId: ringing.call.id, decline: true }).catch(() => {});
  }, [endCall]);

  const hangUp = useCallback(async () => {
    const current = activeRef.current;
    if (!current) return;

    setActive(null);
    await endCall.mutateAsync({ callId: current.call.id }).catch(() => {});
  }, [endCall]);

  const value = useMemo<CallState>(
    () => ({ incoming, active, supported: callsSupported(), start, accept, decline, hangUp, error }),
    [incoming, active, start, accept, decline, hangUp, error],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCalls = () => useContext(Ctx);

function messageFor(err: unknown): string {
  const code = (err as { response?: { data?: { error?: { code?: string } } } })?.response?.data
    ?.error?.code;

  switch (code) {
    case 'CALLS_UNAVAILABLE':
      return 'Calling is not available right now.';
    case 'CALL_IN_PROGRESS':
      return 'There is already a call on this chat.';
    case 'CALL_NOT_RINGING':
      return 'That call has already ended.';
    case 'MATCH_ENDED':
      return 'This match has ended.';
    default:
      return 'The call could not be connected.';
  }
}
