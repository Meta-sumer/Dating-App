import { ageFromDob } from '../lib/age';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/**
 * Loads a match and asserts the caller is one of its two members. Every
 * message/unmatch path goes through this — it is the only authorisation check
 * standing between a user and someone else's conversation.
 */
export async function assertMember(userId: string, matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, userAId: true, userBId: true, unmatchedAt: true },
  });

  if (!match) throw ApiError.notFound('Match not found', 'MATCH_NOT_FOUND');
  if (match.userAId !== userId && match.userBId !== userId) {
    // 404 rather than 403 so ids cannot be probed for existence.
    throw ApiError.notFound('Match not found', 'MATCH_NOT_FOUND');
  }
  if (match.unmatchedAt) throw ApiError.forbidden('This match has ended', 'MATCH_ENDED');

  const otherUserId = match.userAId === userId ? match.userBId : match.userAId;
  return { match, otherUserId };
}

export async function listMatches(userId: string) {
  const matches = await prisma.match.findMany({
    where: {
      unmatchedAt: null,
      OR: [{ userAId: userId }, { userBId: userId }],
    },
    orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
    select: {
      id: true,
      createdAt: true,
      lastMessageAt: true,
      userAId: true,
      userBId: true,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, body: true, senderId: true, createdAt: true, readAt: true },
      },
    },
  });

  const otherIds = matches.map((m) => (m.userAId === userId ? m.userBId : m.userAId));

  const [profiles, unreadCounts] = await Promise.all([
    prisma.profile.findMany({
      where: { userId: { in: otherIds } },
      select: {
        userId: true,
        displayName: true,
        dateOfBirth: true,
        city: true,
        lastActiveAt: true,
        photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
      },
    }),
    prisma.message.groupBy({
      by: ['matchId'],
      where: {
        matchId: { in: matches.map((m) => m.id) },
        senderId: { not: userId },
        readAt: null,
      },
      _count: { _all: true },
    }),
  ]);

  const profileByUser = new Map(profiles.map((p) => [p.userId, p]));
  const unreadByMatch = new Map(unreadCounts.map((u) => [u.matchId, u._count._all]));

  return matches.map((m) => {
    const otherUserId = m.userAId === userId ? m.userBId : m.userAId;
    const p = profileByUser.get(otherUserId);
    const last = m.messages[0] ?? null;

    return {
      id: m.id,
      createdAt: m.createdAt,
      lastMessageAt: m.lastMessageAt,
      unreadCount: unreadByMatch.get(m.id) ?? 0,
      otherUser: {
        userId: otherUserId,
        displayName: p?.displayName ?? 'Someone',
        age: p ? ageFromDob(p.dateOfBirth) : null,
        city: p?.city ?? null,
        lastActiveAt: p?.lastActiveAt ?? null,
        photoUrl: p?.photos[0]?.url ?? null,
      },
      lastMessage: last
        ? {
            id: last.id,
            body: last.body,
            createdAt: last.createdAt,
            isMine: last.senderId === userId,
            readAt: last.readAt,
          }
        : null,
    };
  });
}

export async function listMessages(
  userId: string,
  matchId: string,
  before: Date | undefined,
  limit: number,
) {
  await assertMember(userId, matchId);

  const rows = await prisma.message.findMany({
    where: { matchId, ...(before ? { createdAt: { lt: before } } : {}) },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, body: true, senderId: true, createdAt: true, readAt: true },
  });

  // Newest-first for the cursor, oldest-first for rendering.
  return {
    messages: rows.reverse().map((m) => ({
      id: m.id,
      body: m.body,
      createdAt: m.createdAt,
      isMine: m.senderId === userId,
      readAt: m.readAt,
    })),
    nextCursor: rows.length === limit ? rows[0]?.createdAt.toISOString() : null,
  };
}

export async function sendMessage(userId: string, matchId: string, body: string) {
  const { otherUserId } = await assertMember(userId, matchId);

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: { matchId, senderId: userId, body },
      select: { id: true, body: true, senderId: true, createdAt: true, readAt: true },
    }),
    prisma.match.update({
      where: { id: matchId },
      data: { lastMessageAt: new Date() },
      select: { id: true },
    }),
  ]);

  return { message, otherUserId };
}

export async function markRead(userId: string, matchId: string): Promise<number> {
  await assertMember(userId, matchId);

  const result = await prisma.message.updateMany({
    where: { matchId, senderId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });

  return result.count;
}

export async function unmatch(userId: string, matchId: string): Promise<void> {
  await assertMember(userId, matchId);

  await prisma.match.update({
    where: { id: matchId },
    data: { unmatchedAt: new Date(), unmatchedById: userId },
  });
}
