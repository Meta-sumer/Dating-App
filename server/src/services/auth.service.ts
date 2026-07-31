import { ApiError } from '../lib/errors';
import { hashOtp, randomOtp, sha256, verifyOtp } from '../lib/hash';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { env } from '../env';
import { smsProvider } from './sms.service';

const OTP_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export async function requestOtp(phone: string): Promise<{ expiresAt: Date; devCode?: string }> {
  const existingUser = await prisma.user.findUnique({ where: { phone }, select: { id: true } });

  const code = randomOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  // Invalidate any outstanding codes so an attacker can't keep several alive.
  await prisma.otpCode.updateMany({
    where: { phone, usedAt: null },
    data: { usedAt: new Date() },
  });

  await prisma.otpCode.create({
    data: {
      phone,
      userId: existingUser?.id ?? null,
      codeHash: await hashOtp(code),
      purpose: existingUser ? 'LOGIN' : 'SIGNUP',
      expiresAt,
    },
  });

  await smsProvider.sendOtp(phone, code);

  // Returned only in development so the client can auto-fill during testing.
  return { expiresAt, ...(env.isDev ? { devCode: code } : {}) };
}

export async function verifyOtpAndLogin(
  phone: string,
  code: string,
  userAgent?: string,
): Promise<{ tokens: TokenPair; isNewUser: boolean; userId: string }> {
  const otp = await prisma.otpCode.findFirst({
    where: { phone, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!otp) throw ApiError.badRequest('No active code for this number', 'OTP_NOT_FOUND');
  if (otp.expiresAt < new Date()) throw ApiError.badRequest('Code expired', 'OTP_EXPIRED');
  if (otp.attempts >= MAX_OTP_ATTEMPTS) {
    throw ApiError.tooMany('Too many incorrect attempts, request a new code', 'OTP_LOCKED');
  }

  if (!(await verifyOtp(code, otp.codeHash))) {
    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    throw ApiError.badRequest('Incorrect code', 'OTP_INCORRECT');
  }

  await prisma.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });

  const existing = await prisma.user.findUnique({ where: { phone }, select: { id: true } });
  const isNewUser = !existing;

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { phoneVerifiedAt: new Date(), deletedAt: null },
        select: { id: true },
      })
    : await prisma.user.create({
        data: { phone, phoneVerifiedAt: new Date() },
        select: { id: true },
      });

  return { tokens: await issueTokens(user.id, userAgent), isNewUser, userId: user.id };
}

export async function issueTokens(userId: string, userAgent?: string): Promise<TokenPair> {
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);

  // The row id doubles as the JWT's jti, so a single device can be revoked.
  const row = await prisma.refreshToken.create({
    data: { userId, tokenHash: 'pending', expiresAt, userAgent: userAgent?.slice(0, 255) },
    select: { id: true },
  });

  const refreshToken = signRefreshToken(userId, row.id);

  await prisma.refreshToken.update({
    where: { id: row.id },
    data: { tokenHash: sha256(refreshToken) },
  });

  return { accessToken: signAccessToken(userId), refreshToken };
}

/**
 * Rotates the refresh token. Reuse of an already-rotated token is treated as
 * theft: every session for that user is revoked.
 */
export async function refreshSession(token: string, userAgent?: string): Promise<TokenPair> {
  const payload = verifyRefreshToken(token);

  const row = await prisma.refreshToken.findUnique({ where: { id: payload.jti } });

  if (!row || row.userId !== payload.sub) {
    throw ApiError.unauthorized('Refresh token not recognised', 'REFRESH_INVALID');
  }

  // Two ways a token can be stolen-looking, and both must revoke the family.
  // `revokedAt` is the one that actually fires: rotation revokes the row but the
  // stored hash still matches the old token, so a replay lands here, not on the
  // hash check. Checking the hash first would let a replayed token fall through
  // to a plain 401 and leave the thief's rotated token alive.
  if (row.revokedAt || row.tokenHash !== sha256(token)) {
    await prisma.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw ApiError.unauthorized('Refresh token reuse detected', 'REFRESH_REUSED');
  }

  if (row.expiresAt < new Date()) throw ApiError.unauthorized('Session expired', 'REFRESH_EXPIRED');

  await prisma.refreshToken.update({
    where: { id: row.id },
    data: { revokedAt: new Date() },
  });

  return issueTokens(row.userId, userAgent);
}

export async function logout(token: string): Promise<void> {
  // A malformed token on logout is not worth a 401 — the client wanted out anyway.
  try {
    const payload = verifyRefreshToken(token);
    await prisma.refreshToken.updateMany({
      where: { id: payload.jti, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } catch {
    /* ignore */
  }
}

export async function logoutAll(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
