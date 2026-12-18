// Must come before anything reads process.env. Loading it here rather than in
// index.ts means every entrypoint (server, scripts, tests) gets .env for free.
import 'dotenv/config';

import { z } from 'zod';

// Validate the whole environment once, at boot. A missing secret should crash
// the process on startup rather than surface as a 500 on the first login.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default(''),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  MAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  /** Base for links inside emails, e.g. the password reset deep link. */
  APP_URL: z.string().default('https://nehoapp.com'),

  /**
   * `none` disables calling entirely — the endpoints answer CALLS_UNAVAILABLE
   * rather than issuing tokens nobody can use. Keeps a deployment without
   * LiveKit credentials honest instead of failing at connect time.
   */
  CALL_PROVIDER: z.enum(['none', 'livekit']).default('none'),
  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  /** How long a callee has to pick up before the call is marked MISSED. */
  CALL_RING_TIMEOUT_SEC: z.coerce.number().int().positive().max(120).default(45),

  /**
   * `console` logs instead of delivering, so a dev box never buzzes a real
   * phone. Expo holds the APNs/FCM credentials, so no platform keys live here.
   */
  PUSH_PROVIDER: z.enum(['console', 'expo']).default('console'),
  /** Only needed if the Expo project enforces push security. */
  EXPO_ACCESS_TOKEN: z.string().optional(),

  SMS_PROVIDER: z.enum(['console', 'msg91']).default('console'),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),
  MSG91_SENDER_ID: z.string().optional(),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env and fill it in.`);
  process.exit(1);
}

const raw = parsed.data;

if (
  raw.CALL_PROVIDER === 'livekit' &&
  (!raw.LIVEKIT_URL || !raw.LIVEKIT_API_KEY || !raw.LIVEKIT_API_SECRET)
) {
  // eslint-disable-next-line no-console
  console.error('CALL_PROVIDER=livekit requires LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET');
  process.exit(1);
}

if (raw.SMS_PROVIDER === 'msg91' && (!raw.MSG91_AUTH_KEY || !raw.MSG91_TEMPLATE_ID)) {
  // eslint-disable-next-line no-console
  console.error('SMS_PROVIDER=msg91 requires MSG91_AUTH_KEY and MSG91_TEMPLATE_ID');
  process.exit(1);
}

if (raw.STORAGE_DRIVER === 's3' && (!raw.S3_BUCKET || !raw.S3_REGION)) {
  // eslint-disable-next-line no-console
  console.error('STORAGE_DRIVER=s3 requires S3_BUCKET and S3_REGION');
  process.exit(1);
}

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isDev: raw.NODE_ENV === 'development',
  corsOrigins: raw.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

export type Env = typeof env;
