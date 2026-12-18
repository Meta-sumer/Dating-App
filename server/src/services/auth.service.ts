import bcrypt from 'bcryptjs';

import { ApiError } from '../lib/errors';
import { hashOtp, randomOtp, randomToken, sha256, verifyOtp } from '../lib/hash';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { env } from '../env';
import { mailProvider } from './mail.service';
import { smsProvider } from './sms.service';

const OTP_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;

/** Reset links are short-lived — long enough to reach an inbox, not a day. */
const RESET_TTL_MS = 30 * 60_000;
const PASSWORD_COST = 12;

const normaliseEmail = (email: string) => email.trim().toLowerCase();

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

// --- Email + password ------------------------------------------------------

export async function registerWithEmail(email: string, password: string, userAgent?: string) {
  const normalised = normaliseEmail(email);

  const existing = await prisma.user.findUnique({
    where: { email: normalised },
    select: { id: true, passwordHash: true, deletedAt: true },
  });

  if (existing && existing.deletedAt === null) {
    // Says an account exists, which this endpoint cannot avoid revealing — the
    // address either becomes yours or it does not. `login` stays vague instead.
    throw ApiError.conflict('An account already uses that email', 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, PASSWORD_COST);

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, deletedAt: null },
        select: { id: true },
      })
    : await prisma.user.create({
        data: { email: normalised, passwordHash },
        select: { id: true },
      });

  return { userId: user.id, tokens: await issueTokens(user.id, userAgent) };
}

export async function loginWithEmail(email: string, password: string, userAgent?: string) {
  const user = await prisma.user.findUnique({
    where: { email: normaliseEmail(email) },
    select: { id: true, passwordHash: true, deletedAt: true },
  });

  // One error for "no such address", "no password set" and "wrong password".
  // Distinguishing them tells an attacker which addresses are registered.
  const ok = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok || user.deletedAt !== null) {
    throw ApiError.unauthorized('Those details did not match', 'CREDENTIALS_INVALID');
  }

  return { userId: user.id, tokens: await issueTokens(user.id, userAgent) };
}

/**
 * Starts a reset. Always resolves, whether or not the address is known — a
 * different answer for an unknown email turns this into a way to enumerate
 * accounts. The caller shows "check your inbox" either way.
 */
export async function requestPasswordReset(email: string): Promise<{ devLink?: string }> {
  const user = await prisma.user.findUnique({
    where: { email: normaliseEmail(email) },
    select: { id: true, deletedAt: true },
  });

  if (!user || user.deletedAt !== null) return {};

  // Any earlier link stops working the moment a new one is asked for.
  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  const token = randomToken(32);
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  });

  const link = `${env.APP_URL}/reset-password?token=${token}`;
  await mailProvider.sendPasswordReset(normaliseEmail(email), link);

  // Mirrors `devCode` on the OTP route so the flow is testable without a gateway.
  return env.MAIL_PROVIDER === 'console' ? { devLink: link } : {};
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!row || row.usedAt !== null || row.expiresAt < new Date()) {
    throw ApiError.badRequest('That reset link is no longer valid', 'RESET_TOKEN_INVALID');
  }

  const passwordHash = await bcrypt.hash(password, PASSWORD_COST);

  await prisma.$transaction([
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    // Whoever asked for this may be locking an intruder out, so every existing
    // session dies with the old password.
    prisma.refreshToken.deleteMany({ where: { userId: row.userId } }),
  ]);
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
