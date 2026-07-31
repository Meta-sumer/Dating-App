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

/** Swipes are cheap but bots are not welcome. */
export const swipeLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.isDev ? 1000 : 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json,
});
