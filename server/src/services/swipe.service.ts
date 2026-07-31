import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import type { SwipeAction } from '../generated/prisma/enums';

/**
 * A Match row always stores its pair sorted, so [a,b] and [b,a] collide on the
 * same unique constraint no matter who swiped second.
 */
export function orderPair(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}

export interface SwipeResult {
  matched: boolean;
  match?: {
    id: string;
    createdAt: Date;
    otherUser: { userId: string; displayName: string; photoUrl: string | null };
  };
}

export async function recordSwipe(
  swiperId: string,
  swipeeId: string,
  action: SwipeAction,
): Promise<SwipeResult> {
  if (swiperId === swipeeId) {
    throw ApiError.badRequest('You cannot swipe on yourself', 'SELF_SWIPE');
  }

  const target = await prisma.user.findFirst({
    where: { id: swipeeId, deletedAt: null },
    select: { id: true },
  });
  if (!target) throw ApiError.notFound('That profile is no longer available', 'TARGET_MISSING');

  const blocked = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: swiperId, blockedId: swipeeId },
        { blockerId: swipeeId, blockedId: swiperId },
      ],
    },
    select: { id: true },
  });
  if (blocked) throw ApiError.forbidden('That profile is not available', 'BLOCKED');

  // Re-swiping is idempotent rather than an error — the client may retry after a
  // dropped connection and should get the same answer.
  await prisma.swipe.upsert({
    where: { swiperId_swipeeId: { swiperId, swipeeId } },
    create: { swiperId, swipeeId, action },
    update: { action },
  });

  if (action === 'PASS') return { matched: false };

  const reciprocal = await prisma.swipe.findUnique({
    where: { swiperId_swipeeId: { swiperId: swipeeId, swipeeId: swiperId } },
    select: { action: true },
  });

  if (!reciprocal || reciprocal.action === 'PASS') return { matched: false };

  const [userAId, userBId] = orderPair(swiperId, swipeeId);

  // A simultaneous swipe from both sides can race here; the unique constraint
  // makes the second writer fall through to the existing row.
  const match = await prisma.match
    .upsert({
      where: { userAId_userBId: { userAId, userBId } },
      create: { userAId, userBId },
      update: { unmatchedAt: null, unmatchedById: null },
      select: { id: true, createdAt: true },
    })
    .catch(async (err: unknown) => {
      const found = await prisma.match.findUnique({
        where: { userAId_userBId: { userAId, userBId } },
        select: { id: true, createdAt: true },
      });
      if (found) return found;
      throw err;
    });

  const other = await prisma.profile.findUnique({
    where: { userId: swipeeId },
    select: {
      userId: true,
      displayName: true,
      photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
    },
  });

  return {
    matched: true,
    match: {
      id: match.id,
      createdAt: match.createdAt,
      otherUser: {
        userId: swipeeId,
        displayName: other?.displayName ?? 'Someone',
        photoUrl: other?.photos[0]?.url ?? null,
      },
    },
  };
}

/**
 * How many LIKE/SUPERLIKE this user has spent since `since` — the counter behind
 * the free tier's daily cap. PASS is free and deliberately excluded.
 */
export async function likesSince(userId: string, since: Date): Promise<number> {
  return prisma.swipe.count({
    where: {
      swiperId: userId,
      action: { in: ['LIKE', 'SUPERLIKE'] },
      createdAt: { gte: since },
    },
  });
}

/** People who liked you but whom you have not swiped on yet. */
export async function listLikesReceived(userId: string, limit: number) {
  const swiped = await prisma.swipe.findMany({
    where: { swiperId: userId },
    select: { swipeeId: true },
  });
  const swipedIds = swiped.map((s) => s.swipeeId);

  return prisma.swipe.findMany({
    where: {
      swipeeId: userId,
      action: { in: ['LIKE', 'SUPERLIKE'] },
      swiperId: { notIn: swipedIds.length > 0 ? swipedIds : ['00000000-0000-0000-0000-000000000000'] },
      swiper: { deletedAt: null },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      action: true,
      createdAt: true,
      swiper: {
        select: {
          id: true,
          profile: {
            select: {
              displayName: true,
              dateOfBirth: true,
              city: true,
              photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  });
}
