import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

import { env } from '../env';

const json = {
  error: { code: 'RATE_LIMITED', message: 'Too many requests, please slow down' },
};

/** Broad ceiling applied to the whole API. */
export const globalLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.isDev ? 1000 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
});

/**
 * OTP requests cost real money and are the obvious abuse target, so they get a
 * much tighter budget keyed on the phone number rather than the IP — a single
 * carrier NAT can hide thousands of users behind one address.
 */
export const otpLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.isDev ? 100 : 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
  keyGenerator: (req) => {
    const phone = (req.body as { phone?: unknown } | undefined)?.phone;
    if (typeof phone === 'string' && phone.length > 0) return `phone:${phone}`;
    // Bare req.ip would let an IPv6 client walk its own /128 to get a fresh
    // bucket per request; ipKeyGenerator collapses the address to a /56.
    return `ip:${ipKeyGenerator(req.ip ?? '')}`;
  },
});

/**
 * Console sign-in. Tighter than the app's, and keyed on the email being tried
 * rather than the IP: an admin password is a single guessable secret guarding
 * an account that can ban users, and an attacker behind rotating addresses
 * would otherwise get a fresh budget per request.
 */
export const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.isDev ? 100 : 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
  // Failures are what matter; a correct password should not consume budget.
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = (req.body as { email?: unknown } | undefined)?.email;
    if (typeof email === 'string' && email.length > 0) return `admin:${email.toLowerCase()}`;
    return `ip:${ipKeyGenerator(req.ip ?? '')}`;
  },
});

/**
 * Placing a call rings someone's phone, so the ceiling here is about people,
 * not load. Keyed on the caller rather than the IP: the thing being limited is
 * one account's ability to ring others repeatedly, and a shared network should
 * not pool that budget.
 */
export const callLimiter = rateLimit({
  windowMs: 5 * 60_000,
  limit: env.isDev ? 200 : 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
  keyGenerator: (req) => {
    const userId = (req as { userId?: string }).userId;
    return userId ? `call:${userId}` : `call-ip:${req.ip}`;
  },
});

/** Swipes are cheap but bots are not welcome. */
export const swipeLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.isDev ? 1000 : 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
});
