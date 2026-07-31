import { Router } from 'express';

import { ApiError } from '../lib/errors';
import { currentUserId, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  auditAnswerSchema,
  coupleAcceptSchema,
  insightQuerySchema,
  notificationListSchema,
  subscribeSchema,
} from '../schemas/engagement.schema';
import { uuidParamSchema } from '../schemas/interaction.schema';
import * as auditService from '../services/audit.service';
import * as compatibility from '../services/compatibility.service';
import * as coupleService from '../services/couple.service';
import * as karmaService from '../services/karma.service';
import { assertMember } from '../services/match.service';
import * as notificationService from '../services/notification.service';
import * as subscriptionService from '../services/subscription.service';

// --- Starter audit ---------------------------------------------------------

export const auditRouter = Router();
auditRouter.use(requireAuth);

auditRouter.get('/', async (req, res) => {
  const userId = currentUserId(req);
  const [questions, answers, progress] = await Promise.all([
    auditService.questions(),
    auditService.myAnswers(userId),
    auditService.progress(userId),
  ]);
  res.json({ questions, answers, progress });
});

auditRouter.post('/', validate({ body: auditAnswerSchema }), async (req, res) => {
  const { answers } = req.body as { answers: { questionId: string; optionId: string }[] };
  const result = await auditService.answer(currentUserId(req), answers);
  res.json(result);
});

// --- Karma -----------------------------------------------------------------

export const karmaRouter = Router();
karmaRouter.use(requireAuth);

karmaRouter.get('/', async (req, res) => {
  const userId = currentUserId(req);
  const [total, events] = await Promise.all([
    karmaService.balance(userId),
    karmaService.history(userId),
  ]);
  res.json({ balance: total, events });
});

// --- Couple mode -----------------------------------------------------------

export const coupleRouter = Router();
coupleRouter.use(requireAuth);

coupleRouter.get('/', async (req, res) => {
  const link = await coupleService.current(currentUserId(req));
  res.json({ link });
});

coupleRouter.post('/invite', async (req, res) => {
  const link = await coupleService.invite(currentUserId(req));
  res.status(201).json({ link });
});

coupleRouter.post('/accept', validate({ body: coupleAcceptSchema }), async (req, res) => {
  const { inviteCode } = req.body as { inviteCode: string };
  const link = await coupleService.accept(currentUserId(req), inviteCode);
  res.json({ link });
});

coupleRouter.delete('/', async (req, res) => {
  await coupleService.end(currentUserId(req));
  res.status(204).send();
});

// --- Subscription ----------------------------------------------------------

export const subscriptionRouter = Router();
subscriptionRouter.use(requireAuth);

subscriptionRouter.get('/', async (req, res) => {
  res.json(await subscriptionService.current(currentUserId(req)));
});

subscriptionRouter.post('/', validate({ body: subscribeSchema }), async (req, res) => {
  const { tier, externalRef } = req.body as { tier: 'PLUS' | 'PREMIUM'; externalRef?: string };
  // No payment is taken here — see subscription.service for what this does and
  // does not do. When a store is wired, this must validate a receipt instead of
  // trusting the tier the client asked for.
  const subscription = await subscriptionService.activate(currentUserId(req), tier, externalRef);
  res.json({ subscription, entitlements: await subscriptionService.entitlementsFor(currentUserId(req)) });
});

subscriptionRouter.delete('/', async (req, res) => {
  const subscription = await subscriptionService.cancel(currentUserId(req));
  res.json({ subscription });
});

// --- Notifications ---------------------------------------------------------

export const notificationRouter = Router();
notificationRouter.use(requireAuth);

notificationRouter.get('/', validate({ query: notificationListSchema }), async (req, res) => {
  const userId = currentUserId(req);
  const { limit } = req.query as unknown as { limit: number };
  const [notifications, unread] = await Promise.all([
    notificationService.list(userId, limit),
    notificationService.unreadCount(userId),
  ]);
  res.json({ notifications, unreadCount: unread });
});

notificationRouter.post('/read', async (req, res) => {
  const count = await notificationService.markRead(currentUserId(req));
  res.json({ markedRead: count });
});

notificationRouter.post(
  '/:notificationId/read',
  validate({ params: uuidParamSchema('notificationId') }),
  async (req, res) => {
    const { notificationId } = req.params as { notificationId: string };
    const count = await notificationService.markRead(currentUserId(req), notificationId);
    if (count === 0) throw ApiError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND');
    res.json({ markedRead: count });
  },
);

// --- Match insight ---------------------------------------------------------

export const insightRouter = Router();
insightRouter.use(requireAuth);

/**
 * The full compatibility breakdown for a match. Gated on entitlements — the
 * design puts this behind the paywall ("Match Insight locked").
 */
insightRouter.get(
  '/:matchId',
  validate({ params: uuidParamSchema('matchId'), query: insightQuerySchema }),
  async (req, res) => {
    const userId = currentUserId(req);
    const { matchId } = req.params as { matchId: string };
    const { mode } = req.query as unknown as { mode?: compatibility.Mode };

    // Membership first: an outsider must not learn anything about the pair, not
    // even whether the match exists.
    const { otherUserId } = await assertMember(userId, matchId);

    const entitlements = await subscriptionService.entitlementsFor(userId);
    if (!entitlements.canSeeMatchInsight) {
      throw ApiError.forbidden('Match Insight needs a paid plan', 'INSIGHT_LOCKED');
    }

    const resolved: compatibility.Mode =
      mode === 'COSMIC' && entitlements.canUseCosmicMode ? 'COSMIC' : mode ?? 'TERRA';

    const insight = await compatibility.scorePair(userId, otherUserId, resolved);
    if (!insight) throw ApiError.notFound('Not enough profile data to score', 'INSIGHT_UNAVAILABLE');

    res.json({ insight });
  },
);
