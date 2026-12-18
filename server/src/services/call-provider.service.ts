import { AccessToken } from 'livekit-server-sdk';

import { env } from '../env';
import { ApiError } from '../lib/errors';

export interface CallGrant {
  /** The websocket URL the client connects to. */
  url: string;
  /** Short-lived, scoped to one room and one identity. */
  token: string;
}

export interface CallProvider {
  readonly enabled: boolean;
  /** A join token for `identity` in `roomName`, valid for `ttlSec`. */
  grant(roomName: string, identity: string, ttlSec: number): Promise<CallGrant>;
}

/**
 * No provider configured. Calling is refused up front rather than handing out
 * tokens that cannot connect — a user who taps call should be told it is
 * unavailable, not watch a ring that never completes.
 */
const disabledProvider: CallProvider = {
  enabled: false,
  async grant() {
    throw new ApiError(503, 'CALLS_UNAVAILABLE', 'Calling is not available right now');
  },
};

const livekitProvider: CallProvider = {
  enabled: true,
  async grant(roomName, identity, ttlSec) {
    const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity,
      ttl: ttlSec,
    });

    // Scoped to exactly this room. `roomCreate` is deliberately absent: rooms
    // are created implicitly on first join, and granting it would let a client
    // open rooms of its own choosing.
    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      // Nothing in the product reads data messages, so the capability is not given.
      canPublishData: false,
    });

    return { url: env.LIVEKIT_URL!, token: await token.toJwt() };
  },
};

export const callProvider: CallProvider =
  env.CALL_PROVIDER === 'livekit' ? livekitProvider : disabledProvider;
