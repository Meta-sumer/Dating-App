import { Router } from 'express';
import { z } from 'zod';

import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { currentUserId, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { blockSchema, reportSchema } from '../schemas/interaction.schema';
import { orderPair } from '../services/swipe.service';

export const safetyRouter = Router();

safetyRouter.use(requireAuth);

safetyRouter.post('/block', validate({ body: blockSchema }), async (req, res) => {
  const userId = currentUserId(req);
  const { targetUserId } = req.body as { targetUserId: string };

  if (userId === targetUserId) throw ApiError.badRequest('You cannot block yourself', 'SELF_BLOCK');

  const [userAId, userBId] = orderPair(userId, targetUserId);

  await prisma.$transaction([
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetUserId } },
      create: { blockerId: userId, blockedId: targetUserId },
      update: {},
    }),
    // A block implies an unmatch — the conversation must close immediately.
    prisma.match.updateMany({
      where: { userAId, userBId, unmatchedAt: null },
      data: { unmatchedAt: new Date(), unmatchedById: userId },
    }),
  ]);

  res.status(204).send();
});

safetyRouter.delete(
  '/block/:targetUserId',
  validate({ params: z.object({ targetUserId: z.string().uuid() }) }),
  async (req, res) => {
    const userId = currentUserId(req);
    const { targetUserId } = req.params as { targetUserId: string };

    await prisma.block.deleteMany({ where: { blockerId: userId, blockedId: targetUserId } });
    res.status(204).send();
  },
);

safetyRouter.get('/blocks', async (req, res) => {
  const blocks = await prisma.block.findMany({
    where: { blockerId: currentUserId(req) },
    orderBy: { createdAt: 'desc' },
    select: {
      createdAt: true,
      blocked: {
        select: {
          id: true,
          profile: {
            select: {
              displayName: true,
              photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  });

  res.json({ blocks });
});

safetyRouter.post('/report', validate({ body: reportSchema }), async (req, res) => {
  const userId = currentUserId(req);
  const { reportedUserId, reason, details } = req.body as {
    reportedUserId: string;
    reason:
      | 'FAKE_PROFILE'
      | 'INAPPROPRIATE_PHOTOS'
      | 'HARASSMENT'
      | 'SPAM'
      | 'UNDERAGE'
      | 'OTHER';
    details?: string;
  };

  if (userId === reportedUserId) {
    throw ApiError.badRequest('You cannot report yourself', 'SELF_REPORT');
  }

  const report = await prisma.report.create({
    data: { reporterId: userId, reportedId: reportedUserId, reason, details },
    select: { id: true, status: true, createdAt: true },
  });

  res.status(201).json({ report });
});
