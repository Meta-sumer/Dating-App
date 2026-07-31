import type { Server } from 'socket.io';

/**
 * REST handlers need to push to sockets, and the socket layer needs the services
 * that REST uses. Routing the emit through this tiny registry keeps that
 * dependency one-way and avoids an import cycle.
 */
let io: Server | null = null;

export function setIo(server: Server): void {
  io = server;
}

/** Room name for everything addressed at a single user, across their devices. */
export const userRoom = (userId: string) => `user:${userId}`;
export const matchRoom = (matchId: string) => `match:${matchId}`;

export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(userRoom(userId)).emit(event, payload);
}

export function emitToMatch(matchId: string, event: string, payload: unknown): void {
  io?.to(matchRoom(matchId)).emit(event, payload);
}
