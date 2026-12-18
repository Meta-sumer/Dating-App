import { prisma } from '../lib/prisma';

/**
 * The design's "Replies fast" badge, backed by what people actually do.
 *
 * The signal is the share of replies sent promptly, not an average latency: a
 * mean is wrecked by a single reply sent three days later, while a ratio costs
 * that reply exactly one point.
 */

/** A reply within this counts as prompt. */
export const FAST_REPLY_MS = 30 * 60 * 1000;

/**
 * Below this the ratio is noise — two lucky replies would otherwise brand
 * someone a fast responder for good.
 */
export const MIN_REPLY_SAMPLES = 5;

/** Share of replies that must be prompt. */
export const FAST_REPLY_RATIO = 0.6;

/** Whether the badge is earned. Pure, so the rule is testable on its own. */
export function repliesFast(replyCount: number, fastReplyCount: number): boolean {
  if (replyCount < MIN_REPLY_SAMPLES) return false;
  return fastReplyCount / replyCount >= FAST_REPLY_RATIO;
}

/**
 * Records one message against the sender's reply stats.
 *
 * Only counts when the previous message in the thread came from the other
 * person — messaging after your own message is not replying, so a user who
 * sends ten messages into silence gains nothing. Called after the insert, and
 * deliberately not inside its transaction: a failure here must not lose
 * somebody's message.
 */
export async function recordReply(
  matchId: string,
  senderId: string,
  sentAt: Date,
  previous: { senderId: string; createdAt: Date } | null,
): Promise<void> {
  if (!previous || previous.senderId === senderId) return;

  const waited = sentAt.getTime() - previous.createdAt.getTime();
  const fast = waited <= FAST_REPLY_MS;

  await prisma.profile.updateMany({
    where: { userId: senderId },
    data: {
      replyCount: { increment: 1 },
      ...(fast ? { fastReplyCount: { increment: 1 } } : {}),
    },
  });
}

/** The message a reply would be answering — the newest one already in the thread. */
export async function previousMessage(matchId: string) {
  return prisma.message.findFirst({
    where: { matchId },
    // `id` breaks ties. Two messages can share a millisecond, and ordering on
    // the timestamp alone would then pick either one — so whether a reply got
    // counted would vary between identical runs.
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { senderId: true, createdAt: true },
  });
}
