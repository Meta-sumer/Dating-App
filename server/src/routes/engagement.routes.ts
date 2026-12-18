import { Router } from 'express';
import { z } from 'zod';

import { ApiError } from '../lib/errors';
import { currentUserId, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  auditAnswerSchema,
  coupleAcceptSchema,
  couplePartnerSchema,
  insightQuerySchema,
  karmaPackSchema,
  karmaUnlockSchema,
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
import * as pushService from '../services/push.service';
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
  // A first visit is also when the welcome bonus lands — it is keyed, so calling
  // it on every read awards once.
  await karmaService.awardWelcomeBonus(userId);

  const [total, events] = await Promise.all([
    karmaService.balance(userId),
    karmaService.history(userId),
  ]);
  res.json({
    balance: total,
    events,
    packs: karmaService.PACKS,
    costs: karmaService.COST,
  });
});

/**
 * Spends Karma to unlock something. Idempotent — unlocking the same subject twice
 * costs nothing the second time, and the response says whether it charged.
 */
karmaRouter.post('/unlock', validate({ body: karmaUnlockSchema }), async (req, res) => {
  const { kind, subjectId } = req.body as {
    kind:
      | 'PROFILE_REVEAL'
      | 'INSIGHT'
      | 'FRICTION_REPORT'
      | 'COMPATIBILITY_REPORT'
      | 'RECENT_INTEREST';
    subjectId?: string;
  };

  // Recent Interest is sold by the window, and only the current one is for sale.
  const subject =
    kind === 'RECENT_INTEREST'
      ? karmaService.recentInterestWindow(new Date())
      : (subjectId as string);

  const result = await karmaService.spendToUnlock(currentUserId(req), kind, subject);
  res.json(result);
});

/** Credits a pack. Takes no payment — see the note in karma.service. */
karmaRouter.post('/packs', validate({ body: karmaPackSchema }), async (req, res) => {
  const { packId } = req.body as { packId: string };
  res.json(await karmaService.creditPack(currentUserId(req), packId));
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

/** Partner details typed by the initiator, for a partner with no account yet. */
coupleRouter.put('/partner', validate({ body: couplePartnerSchema }), async (req, res) => {
  const link = await coupleService.setPartnerDetails(
    currentUserId(req),
    req.body as coupleService.PartnerDetailsInput,
  );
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
  const userId = currentUserId(req);
  const { planId, externalRef } = req.body as { planId: string; externalRef?: string };
  // No payment is taken here — see subscription.service. When a store is wired,
  // this must validate a receipt instead of trusting the plan the client asked for.
  const subscription = await subscriptionService.activate(userId, planId, externalRef);
  res.json({ subscription, entitlements: await subscriptionService.entitlementsFor(userId) });
});

/** "Restore Purchase" — re-reads what the account already holds. */
subscriptionRouter.post('/restore', async (req, res) => {
  res.json(await subscriptionService.restore(currentUserId(req)));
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

const deviceSchema = z.object({
  token: z.string().trim().min(1).max(255),
  platform: z.enum(['IOS', 'ANDROID']),
});

/** Registers this device for push. Idempotent — the app calls it on every launch. */
notificationRouter.post('/devices', validate({ body: deviceSchema }), async (req, res) => {
  const { token, platform } = req.body as z.infer<typeof deviceSchema>;
  await pushService.registerDevice(currentUserId(req), token, platform);
  res.status(204).send();
});

/**
 * Forgets a device. Called on sign-out so the next person to use the handset
 * does not receive the previous account's notifications.
 */
notificationRouter.delete('/devices', validate({ body: deviceSchema.pick({ token: true }) }), async (req, res) => {
  const { token } = req.body as { token: string };
  await pushService.unregisterDevice(token);
  res.status(204).send();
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

    // Two ways in, exactly as the design offers them: a plan that unlocks
    // everything, or Karma spent on this one match.
    const entitlements = await subscriptionService.entitlementsFor(userId);
    const paidWithKarma = await karmaService.isUnlocked(userId, 'INSIGHT', matchId);

    if (!entitlements.canSeeMatchInsight && !paidWithKarma) {
      throw ApiError.forbidden('Match Insight is locked', 'INSIGHT_LOCKED');
    }

    const resolved: compatibility.Mode =
      mode === 'COSMIC' && entitlements.canUseCosmicMode ? 'COSMIC' : mode ?? 'TERRA';

    const insight = await compatibility.scorePair(userId, otherUserId, resolved);
    if (!insight) throw ApiError.notFound('Not enough profile data to score', 'INSIGHT_UNAVAILABLE');

    res.json({ insight });
  },
);
