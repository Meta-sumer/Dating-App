import { Router } from 'express';

import { prisma } from '../lib/prisma';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { discoveryRouter } from './discovery.routes';
import {
  auditRouter,
  coupleRouter,
  insightRouter,
  karmaRouter,
  notificationRouter,
  subscriptionRouter,
} from './engagement.routes';
import { callRouter } from './call.routes';
import { matchRouter } from './match.routes';
import { profileRouter } from './profile.routes';
import { safetyRouter } from './safety.routes';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, uptime: process.uptime() });
});

/** Static catalogue the onboarding interest picker renders from. */
apiRouter.get('/interests', async (_req, res) => {
  const interests = await prisma.interest.findMany({
    orderBy: { label: 'asc' },
    select: { slug: true, label: true, emoji: true },
  });
  res.json({ interests });
});

/** Prompt catalogue for the profile prompt picker. */
apiRouter.get('/prompts', async (_req, res) => {
  const prompts = await prisma.prompt.findMany({
    where: { isActive: true },
    orderBy: { position: 'asc' },
    select: { slug: true, question: true },
  });
  res.json({ prompts });
});

// Its own namespace and its own gate — see middleware/admin-auth.ts.
apiRouter.use('/admin', adminRouter);

apiRouter.use('/auth', authRouter);
apiRouter.use('/profiles', profileRouter);
apiRouter.use('/discovery', discoveryRouter);
apiRouter.use('/matches', matchRouter);
apiRouter.use('/calls', callRouter);
apiRouter.use('/safety', safetyRouter);

apiRouter.use('/audit', auditRouter);
apiRouter.use('/karma', karmaRouter);
apiRouter.use('/couple', coupleRouter);
apiRouter.use('/subscription', subscriptionRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/insights', insightRouter);
