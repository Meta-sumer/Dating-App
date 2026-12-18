import type { Server as HttpServer } from 'node:http';

import { Server } from 'socket.io';

import { env } from '../env';
import { verifyAccessToken } from '../lib/jwt';
import { logger } from '../lib/logger';
import * as matchService from '../services/match.service';
import { matchPartnerIds } from '../services/match.service';
import { emitToUser, matchRoom, setIo, userRoom } from './bus';
import { addConnection, removeConnection } from './presence';

interface SocketData {
  userId: string;
}

export function createSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.corsOrigins.length > 0 ? env.corsOrigins : true, credentials: true },
    // React Native has no reliable long-poll fallback story; websockets only
    // keeps behaviour predictable across platforms.
    transports: ['websocket'],
  });

  io.use((socket, next) => {
    const token =
      (socket.handshake.auth as { token?: unknown } | undefined)?.token ??
      socket.handshake.headers.authorization?.replace(/^Bearer /, '');

    if (typeof token !== 'string' || token.length === 0) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    try {
      const { sub } = verifyAccessToken(token);
      (socket.data as SocketData).userId = sub;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const { userId } = socket.data as SocketData;
    void socket.join(userRoom(userId));
    logger.debug({ userId, socketId: socket.id }, 'socket connected');

    /**
     * Joining is authorised per match rather than trusted from the client —
     * otherwise any user could join match:<uuid> and read a stranger's thread.
     */
    socket.on('match:join', async (matchId: unknown, ack?: (r: unknown) => void) => {
      if (typeof matchId !== 'string') {
        ack?.({ ok: false, error: 'BAD_REQUEST' });
        return;
      }
      try {
        await matchService.assertMember(userId, matchId);
        await socket.join(matchRoom(matchId));
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'FORBIDDEN' });
      }
    });

    socket.on('match:leave', (matchId: unknown) => {
      if (typeof matchId === 'string') void socket.leave(matchRoom(matchId));
    });

    // Typing is ephemeral and never persisted, so it only needs room membership,
    // which match:join already vetted.
    socket.on('typing', (payload: unknown) => {
      const matchId = (payload as { matchId?: unknown } | undefined)?.matchId;
      const isTyping = Boolean((payload as { isTyping?: unknown } | undefined)?.isTyping);
      if (typeof matchId !== 'string') return;
      if (!socket.rooms.has(matchRoom(matchId))) return;

      socket.to(matchRoom(matchId)).emit('typing', { matchId, userId, isTyping });
    });

    // Presence is announced only to people who can already see this user in
    // their chat list. Broadcasting it wider would tell strangers when someone
    // is at their phone.
    if (addConnection(userId).becameOnline) void announcePresence(userId, true);

    socket.on('disconnect', (reason) => {
      logger.debug({ userId, reason }, 'socket disconnected');
      if (removeConnection(userId).becameOffline) void announcePresence(userId, false);
    });
  });

  setIo(io);
  return io;
}

/** Tells this user's matches that they came online or went offline. */
async function announcePresence(userId: string, online: boolean): Promise<void> {
  try {
    const partners = await matchPartnerIds(userId);
    for (const partnerId of partners) {
      emitToUser(partnerId, 'presence:changed', { userId, online });
    }
  } catch (err) {
    // Presence is decoration. Failing to announce it must never take a socket
    // connection down with it.
    logger.debug({ err, userId }, 'presence announce failed');
  }
}
