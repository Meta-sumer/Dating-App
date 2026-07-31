import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { queryKeys } from '@/lib/query-client';
import {
  connectSocket,
  disconnectSocket,
  getSocket,
  reconnectWithFreshToken,
} from '@/lib/socket';
import type { AppNotification, Message } from '@/types/api';

interface RealtimeState {
  connected: boolean;
}

const Ctx = createContext<RealtimeState>({ connected: false });

/**
 * Owns the single app-wide socket and turns server pushes into cache updates.
 *
 * Everything here is additive to the existing React Query setup: screens keep
 * their queries and keep working if the socket never connects. The socket makes
 * them live; it is not a dependency.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (status !== 'signedIn') {
      disconnectSocket();
      setConnected(false);
      return;
    }

    let cancelled = false;

    (async () => {
      const socket = await connectSocket();
      if (!socket || cancelled) return;

      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));

      socket.on('connect_error', (err: Error) => {
        // The server rejects the handshake with UNAUTHORIZED when the access
        // token has expired. Reconnecting picks up whatever axios refreshed.
        if (err.message === 'UNAUTHORIZED') void reconnectWithFreshToken();
      });

      // --- messages ---------------------------------------------------------
      socket.on('message:new', (payload: { matchId: string; message: Message }) => {
        const { matchId, message } = payload;

        qc.setQueryData<{ messages: Message[]; nextCursor: string | null }>(
          queryKeys.messages(matchId),
          (prev) => {
            if (!prev) return prev;
            // The sender's own devices are in this room too, and the sender
            // already appended the POST response — dedupe on id.
            if (prev.messages.some((m) => m.id === message.id)) return prev;
            return { ...prev, messages: [...prev.messages, message] };
          },
        );

        void qc.invalidateQueries({ queryKey: queryKeys.matches });
      });

      socket.on('message:read', ({ matchId }: { matchId: string }) => {
        void qc.invalidateQueries({ queryKey: queryKeys.messages(matchId) });
        void qc.invalidateQueries({ queryKey: queryKeys.matches });
      });

      // --- matches ----------------------------------------------------------
      for (const event of ['match:new', 'match:updated', 'match:ended'] as const) {
        socket.on(event, () => void qc.invalidateQueries({ queryKey: queryKeys.matches }));
      }

      socket.on('like:received', () => {
        void qc.invalidateQueries({ queryKey: queryKeys.likes });
      });

      // --- notifications ----------------------------------------------------
      socket.on('notification:new', (row: AppNotification) => {
        qc.setQueryData<{ notifications: AppNotification[]; unreadCount: number }>(
          queryKeys.notifications,
          (prev) =>
            prev
              ? {
                  notifications: [row, ...prev.notifications],
                  unreadCount: prev.unreadCount + 1,
                }
              : prev,
        );
      });
    })();

    return () => {
      cancelled = true;
      disconnectSocket();
      setConnected(false);
    };
  }, [status, qc]);

  // Android kills idle sockets in the background; reconnect on the way back so
  // the user does not return to a silently dead connection.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || status !== 'signedIn') return;
      if (!getSocket()?.connected) void connectSocket();
    });
    return () => sub.remove();
  }, [status]);

  const value = useMemo<RealtimeState>(() => ({ connected }), [connected]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useRealtime = () => useContext(Ctx);
