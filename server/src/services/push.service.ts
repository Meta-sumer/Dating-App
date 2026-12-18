import { env } from '../env';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import type { DevicePlatform } from '../generated/prisma/enums';

/**
 * Push delivery.
 *
 * Goes through Expo's push service rather than APNs/FCM directly: the tokens
 * the app already produces are Expo tokens, and Expo holds the platform
 * credentials, so this stays one HTTPS call instead of two vendor integrations.
 *
 * Every send is best-effort. A notification row is already written and pushed
 * over the socket by `notification.service`, so a failure here costs a buzz,
 * never the notification itself.
 */

export interface PushMessage {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

export interface PushProvider {
  readonly enabled: boolean;
  send(tokens: string[], message: PushMessage): Promise<void>;
}

/** Development provider — logs what would have been sent. */
const consoleProvider: PushProvider = {
  enabled: false,
  async send(tokens, message) {
    logger.info({ tokens: tokens.length, title: message.title }, 'push (console)');
  },
};

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Expo caps a request at 100 messages. */
const BATCH = 100;

const expoProvider: PushProvider = {
  enabled: true,
  async send(tokens, message) {
    for (let i = 0; i < tokens.length; i += BATCH) {
      const batch = tokens.slice(i, i + BATCH);

      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.EXPO_ACCESS_TOKEN
            ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify(
          batch.map((to) => ({
            to,
            title: message.title,
            body: message.body,
            data: message.data,
            sound: 'default',
          })),
        ),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        logger.error({ status: res.status, body: text }, 'expo push send failed');
        return;
      }

      await pruneDeadTokens(batch, res);
    }
  },
};

/**
 * Drops tokens Expo reports as unregistered.
 *
 * Without this the table only ever grows: every reinstall leaves a dead token
 * behind, and each one costs a wasted message on every future send.
 */
async function pruneDeadTokens(batch: string[], res: Response): Promise<void> {
  try {
    const payload = (await res.json()) as {
      data?: { status?: string; details?: { error?: string } }[];
    };

    const dead = (payload.data ?? [])
      .map((ticket, index) =>
        ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered'
          ? batch[index]
          : null,
      )
      .filter((t): t is string => t !== null);

    if (dead.length > 0) {
      await prisma.pushToken.deleteMany({ where: { token: { in: dead } } });
      logger.info({ count: dead.length }, 'pruned unregistered push tokens');
    }
  } catch (err) {
    logger.debug({ err }, 'could not read push receipts');
  }
}

export const pushProvider: PushProvider =
  env.PUSH_PROVIDER === 'expo' ? expoProvider : consoleProvider;

/**
 * Registers a device against a user.
 *
 * Upserts on the *token*, not on (user, token): the token identifies a phone,
 * so when a second person signs in on the same handset the row moves to them.
 * Keying per user would leave the previous account receiving the new one's
 * notifications.
 */
export async function registerDevice(
  userId: string,
  token: string,
  platform: DevicePlatform,
): Promise<void> {
  await prisma.pushToken.upsert({
    where: { token },
    create: { userId, token, platform },
    update: { userId, platform, lastUsedAt: new Date() },
  });
}

/** Forgets a device — called on sign-out, so the next user does not inherit it. */
export async function unregisterDevice(token: string): Promise<void> {
  await prisma.pushToken.deleteMany({ where: { token } });
}

/** Sends to every device a user has registered. */
export async function sendToUser(userId: string, message: PushMessage): Promise<void> {
  const rows = await prisma.pushToken.findMany({
    where: { userId },
    select: { token: true },
  });
  if (rows.length === 0) return;

  await pushProvider.send(
    rows.map((r) => r.token),
    message,
  );
}
