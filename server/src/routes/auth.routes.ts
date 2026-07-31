import { Router } from 'express';

import { currentUserId, requireAuth } from '../middleware/auth';
import { otpLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import { refreshSchema, requestOtpSchema, verifyOtpSchema } from '../schemas/auth.schema';
import * as authService from '../services/auth.service';
import { getMyProfile } from '../services/profile.service';

export const authRouter = Router();

authRouter.post(
  '/otp/request',
  otpLimiter,
  validate({ body: requestOtpSchema }),
  async (req, res) => {
    const { phone } = req.body as { phone: string };
    const result = await authService.requestOtp(phone);
    res.status(202).json(result);
  },
);

authRouter.post('/otp/verify', validate({ body: verifyOtpSchema }), async (req, res) => {
  const { phone, code } = req.body as { phone: string; code: string };
  const { tokens, isNewUser, userId } = await authService.verifyOtpAndLogin(
    phone,
    code,
    req.headers['user-agent'],
  );

  const profile = await getMyProfile(userId);

  res.json({
    ...tokens,
    isNewUser,
    // Lets the client jump straight to onboarding or the deck without a second call.
    needsOnboarding: !profile?.isComplete,
    profile,
  });
});

authRouter.post('/refresh', validate({ body: refreshSchema }), async (req, res) => {
  const { refreshToken } = req.body as { refreshToken: string };
  const tokens = await authService.refreshSession(refreshToken, req.headers['user-agent']);
  res.json(tokens);
});

authRouter.post('/logout', validate({ body: refreshSchema }), async (req, res) => {
  const { refreshToken } = req.body as { refreshToken: string };
  await authService.logout(refreshToken);
  res.status(204).send();
});

authRouter.post('/logout-all', requireAuth, async (req, res) => {
  await authService.logoutAll(currentUserId(req));
  res.status(204).send();
});
