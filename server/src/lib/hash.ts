import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';

/**
 * Refresh tokens are high-entropy already, so a plain sha256 is enough and keeps
 * the lookup a single indexed equality check. Never store the raw token.
 */
export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** OTPs are only 6 digits, so they need a slow hash to resist offline guessing. */
export function hashOtp(code: string): Promise<string> {
  return bcrypt.hash(code, 10);
}

export function verifyOtp(code: string, hash: string): Promise<boolean> {
  return bcrypt.compare(code, hash);
}

export function randomOtp(digits = 6): string {
  const max = 10 ** digits;
  return crypto.randomInt(0, max).toString().padStart(digits, '0');
}

export function randomToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('base64url');
}
