import { Router } from 'express';

import { currentUserId, requireAuth } from '../middleware/auth';
import { otpLimiter } from '../middleware/rate-limit';
import { validate } from '../middleware/validate';
import {
  emailCredentialsSchema,
  forgotPasswordSchema,
  refreshSchema,
  requestOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from '../schemas/auth.schema';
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

/** Shared shape with `/otp/verify` so the client handles one response. */
async function sessionResponse(userId: string, tokens: authService.TokenPair, isNewUser: boolean) {
  const profile = await getMyProfile(userId);
  return { ...tokens, isNewUser, needsOnboarding: !profile?.isComplete, profile };
}

authRouter.post(
  '/email/register',
  otpLimiter,
  validate({ body: emailCredentialsSchema }),
  async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const { userId, tokens } = await authService.registerWithEmail(
      email,
      password,
      req.headers['user-agent'],
    );
    res.status(201).json(await sessionResponse(userId, tokens, true));
  },
);

authRouter.post(
  '/email/login',
  otpLimiter,
  validate({ body: emailCredentialsSchema }),
  async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const { userId, tokens } = await authService.loginWithEmail(
      email,
      password,
      req.headers['user-agent'],
    );
    res.json(await sessionResponse(userId, tokens, false));
  },
);

/** Always 202, known address or not — see the note in `requestPasswordReset`. */
authRouter.post(
  '/password/forgot',
  otpLimiter,
  validate({ body: forgotPasswordSchema }),
  async (req, res) => {
    const { email } = req.body as { email: string };
    res.status(202).json(await authService.requestPasswordReset(email));
  },
);

authRouter.post('/password/reset', validate({ body: resetPasswordSchema }), async (req, res) => {
  const { token, password } = req.body as { token: string; password: string };
  await authService.resetPassword(token, password);
  res.status(204).send();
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
