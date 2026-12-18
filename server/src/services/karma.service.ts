import type { KarmaReason, UnlockKind } from '../generated/prisma/enums';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/**
 * Karma is a spendable currency. The balance is always `SUM(delta)` over an
 * append-only ledger rather than a mutable counter, so the number on screen and
 * the history can never disagree.
 *
 * Spending and the thing it bought are written in **one transaction**: a user who
 * is charged always gets their unlock, and an unlock never exists unpaid.
 */

/** Canonical amounts, so the same action always costs or pays the same. */
export const EARN: Partial<Record<KarmaReason, number>> = {
  WELCOME_BONUS: 100,
  PROFILE_COMPLETED: 25,
  AUDIT_COMPLETED: 20,
  FIRST_MESSAGE: 5,
  REPLIED_QUICKLY: 3,
  REPORTED_CONTENT_UPHELD: 10,
  DAILY_REWARD: 100,
  REPORTED_CONTENT_AGAINST: -20,
  UNMATCH_PENALTY: -3,
};

/** Prices, taken from the design's unlock sheets. */
export const COST: Record<UnlockKind, number> = {
  PROFILE_REVEAL: 100,
  INSIGHT: 20,
  FRICTION_REPORT: 20,
  COMPATIBILITY_REPORT: 20,
  RECENT_INTEREST: 20,
};

/** Which ledger reason a given unlock is recorded under. */
const REASON_FOR: Record<UnlockKind, KarmaReason> = {
  PROFILE_REVEAL: 'PROFILE_REVEAL',
  INSIGHT: 'INSIGHT_UNLOCK',
  FRICTION_REPORT: 'FRICTION_REPORT_UNLOCK',
  COMPATIBILITY_REPORT: 'COMPATIBILITY_REPORT_UNLOCK',
  RECENT_INTEREST: 'RECENT_INTEREST_UNLOCK',
};

/** How long one Karma purchase of Recent Interest covers. */
export const RECENT_INTEREST_WINDOW_HOURS = 12;

/**
 * The window a moment falls in, as a stable id like `2026-08-06T12`.
 *
 * Recent Interest is sold by the window rather than per-liker: the design offers
 * "likes from the last 12 hours" for a flat 20 Karma, which only has one price
 * if it is one subject. Fixed buckets rather than a sliding window because the
 * unlock has to be idempotent — `Unlock` is unique on (userId, kind, subjectId),
 * and a subject that drifted with the clock would charge again on every call.
 *
 * A window is unlocked for good, so likes that arrive later in the same window
 * are covered by the purchase already made.
 */
export function recentInterestWindow(at: Date): string {
  const hour = Math.floor(at.getUTCHours() / RECENT_INTEREST_WINDOW_HOURS) * RECENT_INTEREST_WINDOW_HOURS;
  return `${at.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}`;
}

/** Start of the window a moment belongs to. */
export function recentInterestWindowStart(at: Date): Date {
  const start = new Date(at);
  start.setUTCHours(
    Math.floor(at.getUTCHours() / RECENT_INTEREST_WINDOW_HOURS) * RECENT_INTEREST_WINDOW_HOURS,
    0,
    0,
    0,
  );
  return start;
}

/** Karma packs the store sells. No payment is taken — see subscription.service. */
export const PACKS = [
  { id: 'pack-100', coins: 100, priceInr: 99 },
  { id: 'pack-500', coins: 500, priceInr: 399 },
  { id: 'pack-1200', coins: 1200, priceInr: 799 },
];

export interface AwardInput {
  userId: string;
  reason: KarmaReason;
  note?: string;
  /** Omit for events that may legitimately repeat. */
  idempotencyKey?: string;
  /** Override the canonical amount — used only where it is genuinely variable. */
  delta?: number;
}

/**
 * Records an earn. Repeats of an already-awarded `idempotencyKey` are a no-op
 * rather than an error, so callers can award optimistically from any code path.
 */
export async function award(input: AwardInput): Promise<void> {
  const delta = input.delta ?? EARN[input.reason] ?? 0;

  try {
    await prisma.karmaEvent.create({
      data: {
        userId: input.userId,
        reason: input.reason,
        delta,
        note: input.note,
        idempotencyKey: input.idempotencyKey,
      },
    });
  } catch (err) {
    // P2002 — this key was already awarded. That is the point of the key.
    if ((err as { code?: string }).code === 'P2002') return;
    throw err;
  }
}

/** `DAILY_REWARD` keyed to the UTC day so it can be called on every request. */
export async function awardDailyReward(userId: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  await award({
    userId,
    reason: 'DAILY_REWARD',
    idempotencyKey: `daily:${day}`,
    note: 'Daily check-in reward',
  });
}

export async function awardWelcomeBonus(userId: string): Promise<void> {
  await award({
    userId,
    reason: 'WELCOME_BONUS',
    idempotencyKey: 'welcome',
    note: 'Reward for joining NÉHO',
  });
}

export async function balance(userId: string): Promise<number> {
  const result = await prisma.karmaEvent.aggregate({
    where: { userId },
    _sum: { delta: true },
  });
  return result._sum.delta ?? 0;
}

export async function history(userId: string, limit = 50) {
  return prisma.karmaEvent.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, reason: true, delta: true, note: true, createdAt: true },
  });
}

export async function isUnlocked(
  userId: string,
  kind: UnlockKind,
  subjectId: string,
): Promise<boolean> {
  const row = await prisma.unlock.findUnique({
    where: { userId_kind_subjectId: { userId, kind, subjectId } },
    select: { id: true },
  });
  return row !== null;
}

export interface SpendResult {
  /** True when this call performed the spend; false when it was already unlocked. */
  charged: boolean;
  cost: number;
  balance: number;
}

/**
 * Spends Karma to unlock something. Idempotent: unlocking the same subject twice
 * costs nothing the second time.
 *
 * The balance check and both writes happen inside one transaction, so two
 * simultaneous requests cannot both pass the check and overdraw the account —
 * the unique on (userId, kind, subjectId) makes the loser a no-op.
 */
export async function spendToUnlock(
  userId: string,
  kind: UnlockKind,
  subjectId: string,
  note?: string,
): Promise<SpendResult> {
  const cost = COST[kind];

  if (await isUnlocked(userId, kind, subjectId)) {
    return { charged: false, cost, balance: await balance(userId) };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.karmaEvent.aggregate({
        where: { userId },
        _sum: { delta: true },
      });

      if ((current._sum.delta ?? 0) < cost) {
        throw ApiError.badRequest(
          `You need ${cost} Karma to unlock this`,
          'KARMA_INSUFFICIENT',
        );
      }

      await tx.unlock.create({ data: { userId, kind, subjectId, cost } });
      await tx.karmaEvent.create({
        data: { userId, reason: REASON_FOR[kind], delta: -cost, note },
      });
    });
  } catch (err) {
    // Someone else unlocked the same subject in a parallel request — that is a
    // success from the caller's point of view, and they were not charged twice.
    if ((err as { code?: string }).code === 'P2002') {
      return { charged: false, cost, balance: await balance(userId) };
    }
    throw err;
  }

  return { charged: true, cost, balance: await balance(userId) };
}

/**
 * Credits a Karma pack. There is no payment here — the store receipt would be
 * validated before this is called once billing exists.
 */
export async function creditPack(userId: string, packId: string) {
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) throw ApiError.badRequest('Unknown Karma pack', 'KARMA_PACK_UNKNOWN');

  await prisma.karmaEvent.create({
    data: {
      userId,
      reason: 'KARMA_PACK_PURCHASE',
      delta: pack.coins,
      note: `Purchased a ${pack.coins} Karma pack`,
    },
  });

  return { pack, balance: await balance(userId) };
}
