import { Router } from 'express';

import { currentUserId, requireAuth } from '../middleware/auth';
import { swipeLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import { discoveryQuerySchema, swipeSchema } from '../schemas/interaction.schema';
import { emitToUser } from '../realtime/bus';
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
  await karmaService.awardDailyActive(userId);

  res.json({ cards });
});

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

discoveryRouter.get('/likes', validate({ query: discoveryQuerySchema }), async (req, res) => {
  const { limit } = req.query as unknown as { limit: number };
  const likes = await swipeService.listLikesReceived(currentUserId(req), limit);
  res.json({ likes });
});
