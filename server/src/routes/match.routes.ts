import { Router } from 'express';
import { z } from 'zod';

import { ApiError } from '../lib/errors';
import { chatMediaUpload, publicUrlFor } from '../lib/upload';
import { currentUserId, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { cursorPageSchema, sendMessageSchema } from '../schemas/interaction.schema';
import { emitToMatch, emitToUser } from '../realtime/bus';
import * as karmaService from '../services/karma.service';
import * as matchService from '../services/match.service';
import * as notificationService from '../services/notification.service';

export const matchRouter = Router();

const matchIdParam = z.object({ matchId: z.string().uuid() });

matchRouter.use(requireAuth);

matchRouter.get('/', async (req, res) => {
  const matches = await matchService.listMatches(currentUserId(req));
  res.json({ matches });
});

matchRouter.get(
  '/:matchId/messages',
  validate({ params: matchIdParam, query: cursorPageSchema }),
  async (req, res) => {
    const { matchId } = req.params as { matchId: string };
    const { before, limit } = req.query as unknown as { before?: Date; limit: number };

    const result = await matchService.listMessages(currentUserId(req), matchId, before, limit);
    res.json(result);
  },
);

/**
 * A photo or voice note. Multipart, so it cannot share the JSON route above —
 * the file lands on disk first and the message is created from where it landed.
 */
matchRouter.post(
  '/:matchId/messages/media',
  validate({ params: matchIdParam }),
  chatMediaUpload.single('file'),
  async (req, res) => {
    const userId = currentUserId(req);
    const { matchId } = req.params as { matchId: string };

    if (!req.file) throw ApiError.badRequest('No file was uploaded', 'FILE_MISSING');

    const kind = req.file.mimetype.startsWith('audio/') ? 'AUDIO' : 'IMAGE';
    const durationRaw = Number((req.body as { durationMs?: string }).durationMs);

    const { message, otherUserId } = await matchService.sendMessage(userId, matchId, '', {
      kind,
      mediaUrl: publicUrlFor(req, req.file.filename),
      mediaDurationMs: Number.isFinite(durationRaw) ? Math.round(durationRaw) : null,
    });

    emitToMatch(matchId, 'message:new', { matchId, message });
    emitToUser(otherUserId, 'match:updated', { matchId });

    await notificationService.create({
      userId: otherUserId,
      type: 'MESSAGE_NEW',
      title: 'New message',
      body: kind === 'AUDIO' ? 'Sent a voice note' : 'Sent a photo',
      data: { matchId },
    });

    res.status(201).json({ message: { ...message, isMine: true } });
  },
);

matchRouter.post(
  '/:matchId/messages',
  validate({ params: matchIdParam, body: sendMessageSchema }),
  async (req, res) => {
    const userId = currentUserId(req);
    const { matchId } = req.params as { matchId: string };
    const { body } = req.body as { body: string };

    const { message, otherUserId } = await matchService.sendMessage(userId, matchId, body);

    // Anyone with the thread open gets it live; the recipient also gets a
    // user-level event so their match list badge updates from any screen.
    // No `isMine` here on purpose: this is a broadcast, and the sender's own
    // other devices are in the room too, so no single value is right for every
    // recipient. Clients derive it from `senderId` and dedupe on `id`.
    emitToMatch(matchId, 'message:new', { matchId, message });
    emitToUser(otherUserId, 'match:updated', { matchId });

    await Promise.all([
      notificationService.create({
        userId: otherUserId,
        type: 'MESSAGE_NEW',
        title: 'New message',
        body: body.slice(0, 120),
        data: { matchId },
      }),
      // Keyed per match, so only the opening message of a conversation pays out.
      karmaService.award({
        userId,
        reason: 'FIRST_MESSAGE',
        idempotencyKey: `first-message:${matchId}`,
        note: 'Started a conversation',
      }),
    ]);

    res.status(201).json({ message: { ...message, isMine: true } });
  },
);

matchRouter.post('/:matchId/read', validate({ params: matchIdParam }), async (req, res) => {
  const userId = currentUserId(req);
  const { matchId } = req.params as { matchId: string };

  const count = await matchService.markRead(userId, matchId);
  if (count > 0) emitToMatch(matchId, 'message:read', { matchId, readerId: userId });

  res.json({ markedRead: count });
});

matchRouter.delete('/:matchId', validate({ params: matchIdParam }), async (req, res) => {
  const userId = currentUserId(req);
  const { matchId } = req.params as { matchId: string };

  const { otherUserId } = await matchService.assertMember(userId, matchId);
  await matchService.unmatch(userId, matchId);

  emitToUser(otherUserId, 'match:ended', { matchId });
  res.status(204).send();
});
