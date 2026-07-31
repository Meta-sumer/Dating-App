import type { KarmaReason } from '../generated/prisma/enums';
import { prisma } from '../lib/prisma';

/**
 * Karma is an append-only ledger; the balance is always `SUM(delta)` rather than a
 * mutable counter, so the number on the profile and the history screen can never
 * disagree. Awards that must happen at most once carry an `idempotencyKey`.
 */

/** Canonical deltas, so the same action is always worth the same. */
const DELTA: Record<KarmaReason, number> = {
  PROFILE_COMPLETED: 25,
  AUDIT_COMPLETED: 20,
  FIRST_MESSAGE: 5,
  REPLIED_QUICKLY: 3,
  REPORTED_CONTENT_UPHELD: 10,
  REPORTED_CONTENT_AGAINST: -20,
  DAILY_ACTIVE: 2,
  UNMATCH_PENALTY: -3,
};

export interface AwardInput {
  userId: string;
  reason: KarmaReason;
  note?: string;
  /** Omit for events that may legitimately repeat. */
  idempotencyKey?: string;
  /** Override the canonical delta — used only where the amount is genuinely variable. */
  delta?: number;
}

/**
 * Records an event. Repeats of an already-awarded `idempotencyKey` are a no-op
 * rather than an error, so callers can award optimistically from any code path.
 */
export async function award(input: AwardInput): Promise<void> {
  const delta = input.delta ?? DELTA[input.reason];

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

/** `DAILY_ACTIVE` keyed to the UTC day so it can be called on every request. */
export async function awardDailyActive(userId: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  await award({ userId, reason: 'DAILY_ACTIVE', idempotencyKey: `daily:${day}` });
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
