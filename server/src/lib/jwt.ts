import jwt, { type SignOptions } from 'jsonwebtoken';

import { env } from '../env';
import { ApiError } from './errors';

export interface AccessTokenPayload {
  sub: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  /** RefreshToken row id — lets us revoke a single device without touching others. */
  jti: string;
  type: 'refresh';
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId, type: 'access' } satisfies AccessTokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(userId: string, jti: string): string {
  return jwt.sign({ sub: userId, jti, type: 'refresh' } satisfies RefreshTokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d`,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof payload === 'string' || payload.type !== 'access') {
      throw ApiError.unauthorized('Invalid token', 'TOKEN_INVALID');
    }
    return payload as AccessTokenPayload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Access token expired', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid token', 'TOKEN_INVALID');
  }
}

export interface AdminTokenPayload {
  sub: string;
  type: 'admin';
}

/**
 * Console sessions are a **separate audience**, not an app token with a role
 * claim. `verifyAccessToken` rejects anything whose type is not `access` and
 * this rejects anything that is not `admin`, so neither token can be replayed
 * against the other's routes even though both are signed with the same secret.
 *
 * Short-lived on purpose: a console that can ban accounts should be re-entered
 * rather than kept open, so there is no admin refresh token at all.
 */
export function signAdminToken(adminId: string): string {
  return jwt.sign({ sub: adminId, type: 'admin' } satisfies AdminTokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: '30m',
  });
}

export function verifyAdminToken(token: string): AdminTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof payload === 'string' || payload.type !== 'admin') {
      throw ApiError.unauthorized('Invalid admin token', 'ADMIN_TOKEN_INVALID');
    }
    return payload as AdminTokenPayload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Admin session expired', 'ADMIN_SESSION_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid admin token', 'ADMIN_TOKEN_INVALID');
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (typeof payload === 'string' || payload.type !== 'refresh') {
      throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_INVALID');
    }
    return payload as RefreshTokenPayload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_INVALID');
  }
}
