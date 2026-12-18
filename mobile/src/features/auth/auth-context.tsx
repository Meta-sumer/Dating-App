import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { getPushToken, unregisterDevice } from '@/features/notifications/push';
import { api, clearTokens, saveTokens, setUnauthenticatedHandler, toApiError } from '@/lib/api';
import { StorageKeys, getItem } from '@/lib/storage';
import type { AuthResponse, MyProfile } from '@/types/api';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: Status;
  profile: MyProfile | null;
  /** True once signed in but before onboarding has produced a usable profile. */
  needsOnboarding: boolean;
  requestOtp: (phone: string) => Promise<{ devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<AuthResponse>;
  registerWithEmail: (email: string, password: string) => Promise<AuthResponse>;
  loginWithEmail: (email: string, password: string) => Promise<AuthResponse>;
  requestPasswordReset: (email: string) => Promise<{ devLink?: string }>;
  resetPassword: (token: string, password: string) => Promise<void>;
  refreshProfile: () => Promise<MyProfile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [profile, setProfile] = useState<MyProfile | null>(null);

  const signOut = useCallback(async () => {
    // Before the token is revoked, while the call is still authorised. The
    // device must stop receiving this account's notifications — otherwise the
    // next person to sign in on this handset inherits them.
    const pushToken = await getPushToken().catch(() => null);
    if (pushToken) await unregisterDevice(pushToken).catch(() => undefined);

    const refreshToken = await getItem(StorageKeys.refreshToken);
    if (refreshToken) {
      // Best effort — a failed revoke must not trap the user in a signed-in state.
      await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    }
    await clearTokens();
    setProfile(null);
    setStatus('signedOut');

    // `index.tsx` is the only thing that reads auth status, and it only runs
    // when the app lands on `/`. Clearing the tokens alone left the user sitting
    // on Settings still looking signed in, so send them back through the gate
    // and let it decide. `replace`, not `push` — the signed-in stack must not
    // stay on the back stack once the session is gone.
    router.replace('/');
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api.get<{ profile: MyProfile | null }>('/profiles/me');
      setProfile(res.data.profile);
      setStatus('signedIn');
      return res.data.profile;
    } catch (err) {
      const apiErr = toApiError(err);
      // A 401 here means the stored refresh token is dead too.
      if (apiErr.status === 401) {
        await signOut();
      } else {
        // Anything else — the API is unreachable, or answering with something
        // that is not this API. Leaving `status` on 'loading' would strand the
        // app on its spinner forever, so fall back to the signed-out screen,
        // which is at least usable and retryable.
        setStatus('signedOut');
      }
      return null;
    }
  }, [signOut]);

  // Restore the session on cold start.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const token = await getItem(StorageKeys.accessToken);
      if (cancelled) return;

      if (!token) {
        setStatus('signedOut');
        return;
      }
      await refreshProfile();
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshProfile]);

  // The axios interceptor cannot navigate, so it calls back here instead.
  useEffect(() => {
    setUnauthenticatedHandler(() => {
      setProfile(null);
      setStatus('signedOut');
    });
    return () => setUnauthenticatedHandler(null);
  }, []);

  const requestOtp = useCallback(async (phone: string) => {
    const res = await api.post<{ expiresAt: string; devCode?: string }>('/auth/otp/request', {
      phone,
    });
    return { devCode: res.data.devCode };
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const res = await api.post<AuthResponse>('/auth/otp/verify', { phone, code });
    await saveTokens(res.data);
    setProfile(res.data.profile);
    setStatus('signedIn');
    return res.data;
  }, []);

  /** Register and log in land the same session as `verifyOtp`. */
  const adoptSession = useCallback(async (res: AuthResponse) => {
    await saveTokens(res);
    setProfile(res.profile);
    setStatus('signedIn');
    return res;
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<AuthResponse>('/auth/email/register', { email, password });
      return adoptSession(res.data);
    },
    [adoptSession],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<AuthResponse>('/auth/email/login', { email, password });
      return adoptSession(res.data);
    },
    [adoptSession],
  );

  /**
   * Resolves the same way whether or not the address is registered — the server
   * answers identically on purpose, so the UI must not imply otherwise.
   */
  const requestPasswordReset = useCallback(async (email: string) => {
    const res = await api.post<{ devLink?: string }>('/auth/password/forgot', { email });
    return { devLink: res.data.devLink };
  }, []);

  const resetPassword = useCallback(async (token: string, password: string) => {
    await api.post('/auth/password/reset', { token, password });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      status,
      profile,
      needsOnboarding: status === 'signedIn' && !profile?.isComplete,
      requestOtp,
      verifyOtp,
      registerWithEmail,
      loginWithEmail,
      requestPasswordReset,
      resetPassword,
      refreshProfile,
      signOut,
    }),
    [
      status,
      profile,
      requestOtp,
      verifyOtp,
      registerWithEmail,
      loginWithEmail,
      requestPasswordReset,
      resetPassword,
      refreshProfile,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
