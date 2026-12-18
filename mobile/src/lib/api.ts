import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import Constants from 'expo-constants';

import { rehostMedia } from './media-url';
import { StorageKeys, deleteItem, getItem, setItem } from './storage';

/** Must match `PORT` in `server/.env`. */
const DEV_API_PORT = 4010;

/**
 * Resolving the base URL:
 *  1. EXPO_PUBLIC_API_URL wins — set it for staging/production builds.
 *  2. Otherwise reuse the Metro dev-server host. On a physical device that is
 *     your laptop's LAN IP, which localhost would never reach.
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.split(':')[0];

  // Deriving the host from Metro rather than hardcoding a LAN IP matters: the
  // laptop's address changes every time it rejoins the network, and a baked-in
  // IP fails silently — the app just spins.
  return host ? `http://${host}:${DEV_API_PORT}/api` : `http://localhost:${DEV_API_PORT}/api`;
}

export const API_BASE_URL = resolveBaseUrl();

/** `http://host:port` — API_BASE_URL without the trailing `/api`. */
const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

/**
 * Bound form of `rehostMedia`, using the origin we are currently talking to.
 * See media-url.ts for why the rewrite exists and why it only ever touches
 * developer-machine hosts.
 */
export function resolveMediaUrl(url: string): string;
export function resolveMediaUrl(url: null | undefined): undefined;
export function resolveMediaUrl(url: string | null | undefined): string | undefined;
export function resolveMediaUrl(url: string | null | undefined): string | undefined {
  return rehostMedia(API_ORIGIN, url);
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Normalised shape the UI can render without knowing about axios. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function toApiError(err: unknown): ApiRequestError {
  if (err instanceof ApiRequestError) return err;

  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<ApiErrorBody>;
    const body = axiosErr.response?.data;

    if (body?.error) {
      return new ApiRequestError(
        axiosErr.response?.status ?? 0,
        body.error.code,
        body.error.message,
        body.error.details,
      );
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return new ApiRequestError(0, 'TIMEOUT', 'The request took too long. Try again.');
    }
    return new ApiRequestError(
      axiosErr.response?.status ?? 0,
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection.',
    );
  }

  return new ApiRequestError(0, 'UNKNOWN', err instanceof Error ? err.message : 'Unknown error');
}

// --- token plumbing -------------------------------------------------------

let onUnauthenticated: (() => void) | null = null;

/** Lets the auth provider react to a refresh failure by sending the user to login. */
export function setUnauthenticatedHandler(handler: (() => void) | null): void {
  onUnauthenticated = handler;
}

export async function saveTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> {
  await Promise.all([
    setItem(StorageKeys.accessToken, tokens.accessToken),
    setItem(StorageKeys.refreshToken, tokens.refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([deleteItem(StorageKeys.accessToken), deleteItem(StorageKeys.refreshToken)]);
}

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getItem(StorageKeys.accessToken);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * A screen mounting three queries at once would otherwise fire three refreshes
 * with the same token — and the server treats a reused refresh token as theft
 * and kills every session. One shared in-flight promise prevents that.
 */
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getItem(StorageKeys.refreshToken);
  if (!refreshToken) return null;

  try {
    // Bare axios, not `api` — going through the instance would recurse into
    // this same interceptor.
    const res = await axios.post<{ accessToken: string; refreshToken: string }>(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      { timeout: 15_000 },
    );
    await saveTokens(res.data);
    return res.data.accessToken;
  } catch {
    await clearTokens();
    return null;
  }
}

interface RetriableConfig extends AxiosRequestConfig {
  _retried?: boolean;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;

    const isExpiredToken =
      status === 401 && (code === 'TOKEN_EXPIRED' || code === 'TOKEN_MISSING' || code === 'TOKEN_INVALID');

    if (!config || config._retried || !isExpiredToken) {
      return Promise.reject(toApiError(error));
    }

    config._retried = true;

    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
    const fresh = await refreshPromise;

    if (!fresh) {
      onUnauthenticated?.();
      return Promise.reject(toApiError(error));
    }

    config.headers = { ...config.headers, Authorization: `Bearer ${fresh}` };
    return api.request(config);
  },
);
