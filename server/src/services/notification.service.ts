import type { NotificationType } from '../generated/prisma/enums';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { emitToUser } from '../realtime/bus';
import * as push from './push.service';

/**
 * In-app notification feed. Rows are written wherever the triggering event
 * already happens (a new match, a new message) and pushed over the socket in the
 * same call, so an open app updates without a refetch.
 *
 * Every notification in the product goes through `create`, so push delivery
 * hangs off it rather than off each caller — a new notification type gets a
 * push without anyone remembering to add one.
 */

export interface CreateInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

export async function create(input: CreateInput): Promise<void> {
  const row = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data as never,
    },
    select: { id: true, type: true, title: true, body: true, data: true, createdAt: true },
  });

  emitToUser(input.userId, 'notification:new', row);

  // Best effort, and deliberately not awaited into the caller's failure path: a
  // buzz that does not arrive must never fail the match or message that caused
  // it. The row is already written and already on the socket.
  void push
    .sendToUser(input.userId, {
      title: input.title,
      body: input.body,
      data: { ...input.data, notificationId: row.id, type: input.type },
    })
    .catch((err: unknown) => logger.debug({ err }, 'push delivery failed'));
}

export async function list(userId: string, limit = 50) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      type: true,
      title: true,
      body: true,
      data: true,
      readAt: true,
      createdAt: true,
    },
  });
}

export async function unreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

/** Marks one notification read, or all of them when `id` is omitted. */
export async function markRead(userId: string, id?: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    // Scoped by userId as well as id so a guessed id cannot touch someone else's row.
    where: { userId, readAt: null, ...(id ? { id } : {}) },
    data: { readAt: new Date() },
  });
  return result.count;
}
