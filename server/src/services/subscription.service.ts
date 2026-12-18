import type { SubscriptionTier } from '../generated/prisma/enums';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/**
 * Entitlements, **not payments**. `activate` records a tier so the paywalled
 * surfaces gate for real; nothing here charges anyone, and `externalRef` is where
 * a store receipt will go once billing exists.
 *
 * There is one paid tier — NÉHO Beyond — sold in three billing periods. The design
 * has no feature ladder, so neither does this: you either have Beyond or you do not.
 */

export interface Entitlements {
  tier: SubscriptionTier;
  /** Daily like ceiling; null means unlimited. */
  dailyLikes: number | null;
  canSeeWhoLikedYou: boolean;
  canSeeMatchInsight: boolean;
  canUseCosmicMode: boolean;
  canUseAdvancedFilters: boolean;
  canSeeCuratedProfiles: boolean;
}

const FREE_ENTITLEMENTS: Entitlements = {
  tier: 'FREE',
  dailyLikes: 20,
  canSeeWhoLikedYou: false,
  canSeeMatchInsight: false,
  canUseCosmicMode: false,
  canUseAdvancedFilters: false,
  canSeeCuratedProfiles: false,
};

const BEYOND_ENTITLEMENTS: Entitlements = {
  tier: 'BEYOND',
  dailyLikes: null,
  canSeeWhoLikedYou: true,
  canSeeMatchInsight: true,
  canUseCosmicMode: true,
  canUseAdvancedFilters: true,
  canSeeCuratedProfiles: true,
};

export interface Plan {
  id: string;
  months: number;
  /** What the store charges up front. */
  totalInr: number;
  /** Derived, so the headline price and the total can never disagree. */
  perMonthInr: number;
  savingPercent: number;
  isMostPopular: boolean;
}

const MONTHLY_INR = 699;

function makePlan(id: string, months: number, totalInr: number, isMostPopular = false): Plan {
  const perMonthInr = Math.round(totalInr / months);
  return {
    id,
    months,
    totalInr,
    perMonthInr,
    // Against the 1-month price, which is what the design's "Save 25%" compares to.
    savingPercent: Math.round((1 - perMonthInr / MONTHLY_INR) * 100),
    isMostPopular,
  };
}

export const PLANS: Plan[] = [
  makePlan('beyond-1m', 1, MONTHLY_INR),
  makePlan('beyond-3m', 3, 1499, true),
  makePlan('beyond-12m', 12, 3599),
];

/** The benefit list the design renders, in its order. */
export const BENEFITS = [
  'Curated Profile Access',
  'Deep Insights Access',
  'Recent Interest Access',
  'Personal Insights Access',
  'Compatibility Report Access',
  'Risk & Resilience Access',
];

/**
 * Current entitlements. An expired row degrades to FREE *on read* rather than
 * needing a scheduled job to flip it.
 */
export async function entitlementsFor(userId: string): Promise<Entitlements> {
  const sub = await prisma.subscription.findUnique({ where: { userId } });

  if (!sub || sub.tier === 'FREE') return FREE_ENTITLEMENTS;
  // CANCELLED still entitles until the period ends — only the expiry decides.
  if (sub.status === 'EXPIRED') return FREE_ENTITLEMENTS;
  if (sub.expiresAt && sub.expiresAt < new Date()) return FREE_ENTITLEMENTS;

  return BEYOND_ENTITLEMENTS;
}

export async function current(userId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      tier: true,
      status: true,
      planId: true,
      periodMonths: true,
      startedAt: true,
      expiresAt: true,
      cancelledAt: true,
    },
  });

  const entitlements = await entitlementsFor(userId);

  return {
    subscription: sub ?? {
      tier: 'FREE' as const,
      status: 'ACTIVE' as const,
      planId: null,
      periodMonths: null,
      startedAt: null,
      expiresAt: null,
      cancelledAt: null,
    },
    // What the card's Active/Inactive badge reads from — a cancelled-but-still-
    // running subscription is active, and the client should not have to work
    // that out from three fields.
    isActive: entitlements.tier !== 'FREE',
    entitlements,
    plans: PLANS,
    benefits: BENEFITS,
    name: 'NÉHO Beyond',
  };
}

/**
 * Grants NÉHO Beyond for the chosen period. Called by the client's subscribe
 * action today; when a store is wired this becomes the receipt-validation
 * callback and the route in front of it must stop trusting the client.
 */
export async function activate(userId: string, planId: string, externalRef?: string) {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw ApiError.badRequest('Unknown plan', 'PLAN_UNKNOWN');

  const existing = await prisma.subscription.findUnique({ where: { userId } });

  // Renewing while still active extends from the existing expiry rather than
  // from now, so a renewal never silently discards remaining time.
  const base =
    existing?.expiresAt && existing.expiresAt > new Date() ? existing.expiresAt : new Date();
  const expiresAt = new Date(base);
  expiresAt.setMonth(expiresAt.getMonth() + plan.months);

  return prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      tier: 'BEYOND',
      status: 'ACTIVE',
      planId: plan.id,
      periodMonths: plan.months,
      expiresAt,
      externalRef,
    },
    update: {
      tier: 'BEYOND',
      status: 'ACTIVE',
      planId: plan.id,
      periodMonths: plan.months,
      expiresAt,
      cancelledAt: null,
      externalRef,
    },
    select: {
      tier: true,
      status: true,
      planId: true,
      periodMonths: true,
      startedAt: true,
      expiresAt: true,
    },
  });
}

/** Cancels at period end — benefits continue until `expiresAt` passes. */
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

/**
 * "Restore Purchase" in the design. With no store there is nothing to restore
 * from, so this re-reads what the server already holds — which is the honest
 * behaviour: it tells the user what their account actually has.
 */
export async function restore(userId: string) {
  return current(userId);
}
