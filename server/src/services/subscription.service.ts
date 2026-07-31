import type { SubscriptionTier } from '../generated/prisma/enums';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/**
 * Entitlements, not payments. There is no store integration — `activate` records
 * a tier so the paywalled surfaces (Top profiles, Match Insight, unlimited likes)
 * can be gated for real, and `externalRef` is where a receipt id will go once
 * billing is wired. Nothing here charges anyone.
 */

export interface Entitlements {
  tier: SubscriptionTier;
  /** Daily like ceiling; null means unlimited. */
  dailyLikes: number | null;
  canSeeWhoLikedYou: boolean;
  canSeeMatchInsight: boolean;
  canUseCosmicMode: boolean;
  canUseAdvancedFilters: boolean;
}

const ENTITLEMENTS: Record<SubscriptionTier, Entitlements> = {
  FREE: {
    tier: 'FREE',
    dailyLikes: 20,
    canSeeWhoLikedYou: false,
    canSeeMatchInsight: false,
    canUseCosmicMode: false,
    canUseAdvancedFilters: false,
  },
  PLUS: {
    tier: 'PLUS',
    dailyLikes: 100,
    canSeeWhoLikedYou: true,
    canSeeMatchInsight: true,
    canUseCosmicMode: true,
    canUseAdvancedFilters: false,
  },
  PREMIUM: {
    tier: 'PREMIUM',
    dailyLikes: null,
    canSeeWhoLikedYou: true,
    canSeeMatchInsight: true,
    canUseCosmicMode: true,
    canUseAdvancedFilters: true,
  },
};

export const PLANS = [
  { tier: 'PLUS' as const, name: 'Ného Plus', priceInr: 499, period: 'month' },
  { tier: 'PREMIUM' as const, name: 'Ného Premium', priceInr: 999, period: 'month' },
];

/**
 * Current entitlements. An expired row degrades to FREE on read rather than
 * needing a scheduled job to flip it.
 */
export async function entitlementsFor(userId: string): Promise<Entitlements> {
  const sub = await prisma.subscription.findUnique({ where: { userId } });

  if (!sub || sub.status !== 'ACTIVE') return ENTITLEMENTS.FREE;
  if (sub.expiresAt && sub.expiresAt < new Date()) return ENTITLEMENTS.FREE;

  return ENTITLEMENTS[sub.tier];
}

export async function current(userId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: { tier: true, status: true, startedAt: true, expiresAt: true, cancelledAt: true },
  });

  return {
    subscription: sub ?? { tier: 'FREE' as const, status: 'ACTIVE' as const, startedAt: null, expiresAt: null, cancelledAt: null },
    entitlements: await entitlementsFor(userId),
    plans: PLANS,
  };
}

/**
 * Grants a tier. Called by the client's "subscribe" action today; when a store is
 * wired this becomes the receipt-validation callback and the route in front of it
 * should stop trusting the client.
 */
export async function activate(userId: string, tier: SubscriptionTier, externalRef?: string) {
  if (tier === 'FREE') throw ApiError.badRequest('FREE is not a purchasable tier', 'PLAN_INVALID');

  const expiresAt = new Date(Date.now() + 30 * 86_400_000);

  return prisma.subscription.upsert({
    where: { userId },
    create: { userId, tier, status: 'ACTIVE', expiresAt, externalRef },
    update: { tier, status: 'ACTIVE', expiresAt, cancelledAt: null, externalRef },
    select: { tier: true, status: true, startedAt: true, expiresAt: true },
  });
}

/** Cancels at period end — the row stays ACTIVE until `expiresAt` passes. */
export async function cancel(userId: string) {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub || sub.tier === 'FREE') {
    throw ApiError.badRequest('No paid subscription to cancel', 'SUBSCRIPTION_NONE');
  }

  return prisma.subscription.update({
    where: { userId },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
    select: { tier: true, status: true, expiresAt: true, cancelledAt: true },
  });
}
