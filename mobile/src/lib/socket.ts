import { io, type Socket } from 'socket.io-client';

import { API_BASE_URL } from './api';
import { StorageKeys, getItem } from './storage';

/**
 * Socket.IO connection to the realtime server.
 *
 * The socket authenticates with the access token in the handshake, which the
 * server verifies once on connect — there is no per-event auth. That means a
 * token that expires mid-session cannot be refreshed in place: the connection is
 * torn down and rebuilt with a fresh token instead (see `reconnectWithFreshToken`).
 */

/** The API base ends in `/api`; Socket.IO is mounted on the bare origin. */
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export async function connectSocket(): Promise<Socket | null> {
  const token = await getItem(StorageKeys.accessToken);
  if (!token) return null;

  // Already connected with a token — reuse rather than opening a second socket.
  if (socket?.connected) return socket;

  socket?.disconnect();

  socket = io(SOCKET_URL, {
    // The server accepts websocket only; long-polling has no reliable story on
    // React Native and would just fail slowly.
    transports: ['websocket'],
    auth: { token },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
  });

  return socket;
}

export function disconnectSocket(): void {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
}

/**
 * Rebuilds the connection with whatever token is now in storage. Called when the
 * server rejects the handshake, which for this server means the access token was
 * expired or invalid.
 */
export async function reconnectWithFreshToken(): Promise<Socket | null> {
  disconnectSocket();
  return connectSocket();
}

/** Joins a match room; membership is verified server-side, never trusted from here. */
export function joinMatch(matchId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const s = socket;
    if (!s?.connected) {
      resolve(false);
      return;
    }

    // The ack may never arrive if the connection drops mid-flight, so the join
    // is bounded rather than left hanging forever.
    const timer = setTimeout(() => resolve(false), 5000);
    s.emit('match:join', matchId, (result: { ok?: boolean } | undefined) => {
      clearTimeout(timer);
      resolve(result?.ok === true);
    });
  });
}

export function leaveMatch(matchId: string): void {
  socket?.emit('match:leave', matchId);
}

export function sendTyping(matchId: string, isTyping: boolean): void {
  socket?.emit('typing', { matchId, isTyping });
}
