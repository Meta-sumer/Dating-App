import { Router } from 'express';
import { z } from 'zod';

import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { MAX_VIDEO_MS, photoUpload, publicUrlFor, videoUpload } from '../lib/upload';
import { currentUserId, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  addPhotoSchema,
  patchProfileSchema,
  reorderPhotosSchema,
  setInterestsSchema,
  setIntentSchema,
  setPromptsSchema,
  setVisibilitySchema,
  updateBirthDetailsSchema,
  updateLifestyleSchema,
  updateLocationSchema,
  updatePreferenceSchema,
  upsertProfileSchema,
} from '../schemas/profile.schema';
import * as profileService from '../services/profile.service';
import * as authService from '../services/auth.service';

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get('/me', async (req, res) => {
  const profile = await profileService.getMyProfile(currentUserId(req));
  res.json({ profile });
});

profileRouter.put('/me', validate({ body: upsertProfileSchema }), async (req, res) => {
  const profile = await profileService.upsertProfile(
    currentUserId(req),
    req.body as profileService.ProfileInput,
  );
  res.json({ profile });
});

profileRouter.patch('/me', validate({ body: patchProfileSchema }), async (req, res) => {
  const profile = await profileService.upsertProfile(
    currentUserId(req),
    req.body as profileService.ProfileInput,
  );
  res.json({ profile });
});

profileRouter.put('/me/location', validate({ body: updateLocationSchema }), async (req, res) => {
  const profile = await profileService.updateLocation(
    currentUserId(req),
    req.body as { latitude: number; longitude: number; city?: string },
  );
  res.json({ profile });
});

profileRouter.put(
  '/me/preferences',
  validate({ body: updatePreferenceSchema }),
  async (req, res) => {
    const profile = await profileService.updatePreference(
      currentUserId(req),
      req.body as Parameters<typeof profileService.updatePreference>[1],
    );
    res.json({ profile });
  },
);

profileRouter.put('/me/interests', validate({ body: setInterestsSchema }), async (req, res) => {
  const { slugs } = req.body as { slugs: string[] };
  const profile = await profileService.setInterests(currentUserId(req), slugs);
  res.json({ profile });
});

profileRouter.put('/me/lifestyle', validate({ body: updateLifestyleSchema }), async (req, res) => {
  const profile = await profileService.updateLifestyle(
    currentUserId(req),
    req.body as profileService.LifestyleInput,
  );
  res.json({ profile });
});

profileRouter.put('/me/birth', validate({ body: updateBirthDetailsSchema }), async (req, res) => {
  const profile = await profileService.updateBirthDetails(
    currentUserId(req),
    req.body as profileService.BirthDetailsInput,
  );
  res.json({ profile });
});

profileRouter.put('/me/intent', validate({ body: setIntentSchema }), async (req, res) => {
  const { intent } = req.body as { intent: 'DATING' | 'COUPLE' };
  const profile = await profileService.setIntent(currentUserId(req), intent);
  res.json({ profile });
});

profileRouter.put('/me/prompts', validate({ body: setPromptsSchema }), async (req, res) => {
  const { answers } = req.body as { answers: { promptSlug: string; answer: string }[] };
  const profile = await profileService.setPrompts(currentUserId(req), answers);
  res.json({ profile });
});

profileRouter.put('/me/visibility', validate({ body: setVisibilitySchema }), async (req, res) => {
  const { isVisible } = req.body as { isVisible: boolean };
  const profile = await profileService.setVisibility(currentUserId(req), isVisible);
  res.json({ profile });
});

profileRouter.post('/me/photos', validate({ body: addPhotoSchema }), async (req, res) => {
  const profile = await profileService.addPhoto(
    currentUserId(req),
    req.body as { url: string; storageKey?: string; width?: number; height?: number },
  );
  res.status(201).json({ profile });
});

/**
 * Multipart upload that stores the file and attaches it in one round trip, so a
 * dropped connection can never leave an orphaned file with no Photo row.
 * Dimensions are optional and come from the client's image picker.
 */
profileRouter.post('/me/photos/upload', photoUpload.single('file'), async (req, res) => {
  if (!req.file) throw ApiError.badRequest('No file uploaded', 'FILE_MISSING');

  const dims = z
    .object({
      width: z.coerce.number().int().positive().optional(),
      height: z.coerce.number().int().positive().optional(),
    })
    .safeParse(req.body ?? {});

  const profile = await profileService.addPhoto(currentUserId(req), {
    url: publicUrlFor(req, req.file.filename),
    storageKey: req.file.filename,
    width: dims.success ? dims.data.width : undefined,
    height: dims.success ? dims.data.height : undefined,
  });

  res.status(201).json({ profile });
});

/**
 * Video upload. Two parts in one request — the clip and the still the grid shows
 * for it — because a video row without a thumbnail cannot be rendered, and two
 * requests could leave exactly that.
 */
profileRouter.post(
  '/me/photos/upload-video',
  videoUpload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  async (req, res) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const video = files?.file?.[0];
    const thumbnail = files?.thumbnail?.[0];

    if (!video) throw ApiError.badRequest('No video uploaded', 'FILE_MISSING');
    if (!thumbnail) throw ApiError.badRequest('No thumbnail uploaded', 'THUMBNAIL_MISSING');

    const meta = z
      .object({
        width: z.coerce.number().int().positive().optional(),
        height: z.coerce.number().int().positive().optional(),
        durationMs: z.coerce.number().int().positive().max(MAX_VIDEO_MS).optional(),
      })
      .safeParse(req.body ?? {});

    if (!meta.success) {
      throw ApiError.badRequest(
        `Videos must be ${MAX_VIDEO_MS / 1000} seconds or shorter`,
        'VIDEO_TOO_LONG',
      );
    }

    const profile = await profileService.addPhoto(currentUserId(req), {
      url: publicUrlFor(req, video.filename),
      storageKey: video.filename,
      kind: 'VIDEO',
      thumbnailUrl: publicUrlFor(req, thumbnail.filename),
      width: meta.data.width,
      height: meta.data.height,
      durationMs: meta.data.durationMs,
    });

    res.status(201).json({ profile });
  },
);

/**
 * Photo verification: a selfie, reviewed by a human in the admin console.
 *
 * Reuses `photoUpload` so the same mime and size rules apply — a selfie is a
 * photo, and there is no reason for it to be looser than the ones on a profile.
 */
profileRouter.post('/me/verification', photoUpload.single('file'), async (req, res) => {
  if (!req.file) throw ApiError.badRequest('No file uploaded', 'FILE_MISSING');

  const profile = await profileService.submitVerification(
    currentUserId(req),
    publicUrlFor(req, req.file.filename),
  );

  res.status(201).json({ profile });
});

profileRouter.put('/me/photos/order', validate({ body: reorderPhotosSchema }), async (req, res) => {
  const { photoIds } = req.body as { photoIds: string[] };
  const profile = await profileService.reorderPhotos(currentUserId(req), photoIds);
  res.json({ profile });
});

profileRouter.delete(
  '/me/photos/:photoId',
  validate({ params: z.object({ photoId: z.string().uuid() }) }),
  async (req, res) => {
    const { photoId } = req.params as { photoId: string };
    const profile = await profileService.deletePhoto(currentUserId(req), photoId);
    res.json({ profile });
  },
);

profileRouter.delete('/me', async (req, res) => {
  const userId = currentUserId(req);
  await profileService.deleteAccount(userId);
  await authService.logoutAll(userId);
  res.status(204).send();
});

profileRouter.get(
  '/:userId',
  validate({ params: z.object({ userId: z.string().uuid() }) }),
  async (req, res) => {
    const viewerId = currentUserId(req);
    const { userId } = req.params as { userId: string };

    if (userId === viewerId) {
      const profile = await profileService.getMyProfile(viewerId);
      res.json({ profile });
      return;
    }

    // You may only view someone you have matched with, or someone currently in
    // your deck. Anything else would let the app be scraped profile-by-profile.
    const [match, swipe] = await Promise.all([
      prisma.match.findFirst({
        where: {
          unmatchedAt: null,
          OR: [
            { userAId: viewerId, userBId: userId },
            { userAId: userId, userBId: viewerId },
          ],
        },
        select: { id: true },
      }),
      prisma.swipe.findFirst({
        where: { swiperId: userId, swipeeId: viewerId, action: { in: ['LIKE', 'SUPERLIKE'] } },
        select: { id: true },
      }),
    ]);

    if (!match && !swipe) {
      throw ApiError.notFound('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const profile = await profileService.getPublicProfile(viewerId, userId);
    res.json({ profile });
  },
);
