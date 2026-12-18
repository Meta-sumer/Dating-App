import { Router } from 'express';
import { z } from 'zod';

import { currentUserId, requireAuth } from '../middleware/auth';
import { callLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import * as callService from '../services/call.service';

export const callRouter = Router();

callRouter.use(requireAuth);

const callIdParam = z.object({ callId: z.string().uuid() });

const startSchema = z.object({
  matchId: z.string().uuid(),
  kind: z.enum(['VOICE', 'VIDEO']),
});

/**
 * Rings the other person. Rate limited because ringing someone is a push-like
 * interruption — without a ceiling this is a harassment vector, not just a
 * load concern.
 */
callRouter.post('/', callLimiter, validate({ body: startSchema }), async (req, res) => {
  const { matchId, kind } = req.body as z.infer<typeof startSchema>;
  const result = await callService.startCall(currentUserId(req), matchId, kind);
  res.status(201).json(result);
});

callRouter.post('/:callId/accept', validate({ params: callIdParam }), async (req, res) => {
  const { callId } = req.params as { callId: string };
  res.json(await callService.acceptCall(currentUserId(req), callId));
});

callRouter.post('/:callId/decline', validate({ params: callIdParam }), async (req, res) => {
  const { callId } = req.params as { callId: string };
  res.json(await callService.endCall(currentUserId(req), callId, 'DECLINE'));
});

/** Hanging up, and also the caller cancelling a call still ringing. */
callRouter.post('/:callId/end', validate({ params: callIdParam }), async (req, res) => {
  const { callId } = req.params as { callId: string };
  res.json(await callService.endCall(currentUserId(req), callId, 'HANGUP'));
});

const historyQuery = z.object({
  matchId: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

callRouter.get('/', validate({ query: historyQuery }), async (req, res) => {
  const { matchId, limit } = req.query as unknown as z.infer<typeof historyQuery>;
  res.json({ calls: await callService.listForMatch(currentUserId(req), matchId, limit) });
});
