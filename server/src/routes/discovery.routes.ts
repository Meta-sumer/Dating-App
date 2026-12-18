import { Router } from 'express';

import { currentUserId, requireAuth } from '../middleware/auth';
import { swipeLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import {
  dailyPositionParamSchema,
  discoveryQuerySchema,
  swipeSchema,
} from '../schemas/interaction.schema';
import { emitToUser } from '../realtime/bus';
import * as dailyService from '../services/daily.service';
import * as discoveryService from '../services/discovery.service';
import * as karmaService from '../services/karma.service';
import * as notificationService from '../services/notification.service';
import * as subscriptionService from '../services/subscription.service';
import * as swipeService from '../services/swipe.service';
import { ApiError } from '../lib/errors';

export const discoveryRouter = Router();

discoveryRouter.use(requireAuth);

discoveryRouter.get('/deck', validate({ query: discoveryQuerySchema }), async (req, res) => {
  const userId = currentUserId(req);
  const { limit } = req.query as unknown as { limit: number };

  const cards = await discoveryService.getDeck(userId, limit);
  await discoveryService.touchLastActive(userId);
  // Keyed to the UTC day, so calling it on every deck load awards at most once.
  await karmaService.awardDailyReward(userId);

  res.json({ cards });
});

/** "Your Daily 10" — the curated batch, with the locked slots left locked. */
discoveryRouter.get('/daily', async (req, res) => {
  const userId = currentUserId(req);
  const batch = await dailyService.today(userId);
  await discoveryService.touchLastActive(userId);
  await karmaService.awardDailyReward(userId);

  res.json(batch);
});

/**
 * Spends Karma to reveal one slot of today's batch.
 *
 * Addressed by *position*, not by user id, because the client is not told who
 * is behind a locked slot — and it must not be: `GET /profiles/:userId` lets you
 * read anyone currently in your deck, so an id here would be the whole profile
 * for free.
 */
discoveryRouter.post(
  '/daily/:position/unlock',
  validate({ params: dailyPositionParamSchema }),
  async (req, res) => {
    const { position } = req.params as unknown as { position: number };
    res.json(await dailyService.unlockPick(currentUserId(req), position));
  },
);

discoveryRouter.post(
  '/swipe',
  swipeLimiter,
  validate({ body: swipeSchema }),
  async (req, res) => {
    const userId = currentUserId(req);
    const { targetUserId, action } = req.body as {
      targetUserId: string;
      action: 'LIKE' | 'PASS' | 'SUPERLIKE';
    };

    // Likes are the metered action; a PASS costs nothing and is never capped.
    if (action !== 'PASS') {
      const entitlements = await subscriptionService.entitlementsFor(userId);
      if (entitlements.dailyLikes !== null) {
        const used = await swipeService.likesSince(userId, startOfUtcDay());
        if (used >= entitlements.dailyLikes) {
          throw ApiError.tooMany(
            `You have used today's ${entitlements.dailyLikes} likes`,
            'DAILY_LIKE_LIMIT',
          );
        }
      }
    }

    const result = await swipeService.recordSwipe(userId, targetUserId, action);

    if (result.matched && result.match) {
      // The other side is not making a request right now, so push it.
      emitToUser(targetUserId, 'match:new', { matchId: result.match.id });
      await Promise.all([
        notificationService.create({
          userId: targetUserId,
          type: 'MATCH_NEW',
          title: "It's a match",
          body: 'You both liked each other. Say hello.',
          data: { matchId: result.match.id },
        }),
        notificationService.create({
          userId,
          type: 'MATCH_NEW',
          title: "It's a match",
          body: 'You both liked each other. Say hello.',
          data: { matchId: result.match.id },
        }),
      ]);
    } else if (action !== 'PASS') {
      emitToUser(targetUserId, 'like:received', {});
      await notificationService.create({
        userId: targetUserId,
        type: 'LIKE_RECEIVED',
        title: 'Someone liked you',
        // Deliberately anonymous: who it was is behind the Likes paywall.
        body: 'Open Likes to see who.',
      });
    }

    res.json(result);
  },
);

function startOfUtcDay(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Recent Interest.
 *
 * Two ways to see who liked you, exactly as the design offers them: a plan that
 * reveals everyone, or Karma that buys one 12-hour window. Anything not covered
 * comes back stripped of identity — see `listLikesReceived`.
 */
discoveryRouter.get('/likes', validate({ query: discoveryQuerySchema }), async (req, res) => {
  const userId = currentUserId(req);
  const { limit } = req.query as unknown as { limit: number };

  const entitlements = await subscriptionService.entitlementsFor(userId);

  let reveal: (likedAt: Date) => boolean;

  if (entitlements.canSeeWhoLikedYou) {
    reveal = () => true;
  } else {
    // Only the current window is purchasable, so that is the only one worth
    // checking — an older window's likes stay locked even if it was once bought.
    const window = karmaService.recentInterestWindow(new Date());
    const unlocked = await karmaService.isUnlocked(userId, 'RECENT_INTEREST', window);
    const from = karmaService.recentInterestWindowStart(new Date());
    reveal = unlocked ? (likedAt) => likedAt >= from : () => false;
  }

  const likes = await swipeService.listLikesReceived(userId, limit, reveal);

  res.json({
    likes,
    window: {
      id: karmaService.recentInterestWindow(new Date()),
      hours: karmaService.RECENT_INTEREST_WINDOW_HOURS,
      cost: karmaService.COST.RECENT_INTEREST,
      unlockedByPlan: entitlements.canSeeWhoLikedYou,
    },
  });
});
