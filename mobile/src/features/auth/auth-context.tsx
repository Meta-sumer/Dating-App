import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
  refreshProfile: () => Promise<MyProfile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [profile, setProfile] = useState<MyProfile | null>(null);

  const signOut = useCallback(async () => {
    const refreshToken = await getItem(StorageKeys.refreshToken);
    if (refreshToken) {
      // Best effort — a failed revoke must not trap the user in a signed-in state.
      await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    }
    await clearTokens();
    setProfile(null);
    setStatus('signedOut');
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

  const value = useMemo<AuthState>(
    () => ({
      status,
      profile,
      needsOnboarding: status === 'signedIn' && !profile?.isComplete,
      requestOtp,
      verifyOtp,
      refreshProfile,
      signOut,
    }),
    [status, profile, requestOtp, verifyOtp, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
