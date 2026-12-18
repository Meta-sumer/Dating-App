import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/features/auth/auth-context';
import { getPushToken, notifications, registerDevice } from '@/features/notifications/push';

/**
 * Registers this device once signed in, and routes taps on a notification.
 *
 * `expo-notifications` is reached only through `notifications()` — see the note
 * in push.ts about why importing it here would crash Expo Go on boot.
 *
 * Registration repeats on every sign-in rather than once ever: Expo rotates
 * tokens on reinstall and on some OS updates, and the server upserts, so
 * re-registering is the cheapest way to stay current.
 */
export function usePushRegistration(): void {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status !== 'signedIn') return;

    let cancelled = false;

    void (async () => {
      const token = await getPushToken();
      // Null in Expo Go, on a simulator, or when permission was refused. All
      // three are ordinary states, not failures.
      if (!token || cancelled) return;
      await registerDevice(token).catch(() => undefined);
    })();

    return () => {
      cancelled = true;
    };
  }, [status]);

  // Opening the app from a notification should land where it is about, not on
  // whatever screen happened to be last.
  useEffect(() => {
    const mod = notifications();
    if (!mod) return;

    const sub = mod.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        type?: string;
        matchId?: string;
      };

      // A call is handled by the socket once the app is running; the tap only
      // needs to bring it to the conversation the ring came from.
      if (data?.matchId) {
        router.push({ pathname: '/chat/[matchId]', params: { matchId: data.matchId } });
        return;
      }

      if (data?.type) router.push('/(tabs)/notifications');
    });

    return () => sub.remove();
  }, [router]);
}
