import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { api } from '@/lib/api';

/**
 * Push registration.
 *
 * **`expo-notifications` must never be imported at module scope.** Remote push
 * was removed from Expo Go on Android in SDK 53, and loading the module there
 * throws — which, since the auth context imports this file, took the whole app
 * down on boot rather than merely disabling push.
 *
 * It is therefore loaded lazily *and only after* checking the execution
 * environment: the failure is not synchronous, so a try/catch around the
 * `require` still lets the error escape. Everything here returns null or no-ops
 * where push is unavailable, so it simply does not happen in Expo Go — the same
 * shape as the calling seam — and the rest of the app is unaffected.
 */

type NotificationsModule = typeof import('expo-notifications');

let cached: NotificationsModule | null = null;
let probed = false;

/**
 * Whether this is Expo Go, where remote push does not exist on Android.
 *
 * Checked *before* loading rather than by catching a failed load: the module
 * does not fail synchronously, so a try/catch around the `require` still lets
 * the error escape and surface as an uncaught error. The only reliable move is
 * not to touch it here at all.
 */
function isExpoGoAndroid(): boolean {
  return (
    Platform.OS === 'android' &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  );
}

/** The module, or null in Expo Go and anywhere else it cannot load. */
export function notifications(): NotificationsModule | null {
  if (probed) return cached;
  probed = true;

  if (isExpoGoAndroid()) {
    cached = null;
    return cached;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-notifications') as NotificationsModule;
  } catch {
    cached = null;
  }

  return cached;
}

let handlerSet = false;

/**
 * Foreground behaviour — a banner while the app is open, matching the socket
 * feed. Set on first use rather than at import, for the reason above.
 */
function ensureHandler(mod: NotificationsModule): void {
  if (handlerSet) return;

  mod.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  handlerSet = true;
}

/** The Expo push token for this device, or null where one cannot exist. */
export async function getPushToken(): Promise<string | null> {
  const mod = notifications();
  if (!mod) return null;

  // A simulator has no push capability, and asking produces a confusing error
  // rather than a token.
  if (!Device.isDevice) return null;

  ensureHandler(mod);

  const existing = await mod.getPermissionsAsync();
  const granted = existing.granted || (await mod.requestPermissionsAsync()).granted;
  if (!granted) return null;

  // Android needs a channel before anything is delivered, and the one used for
  // calls is set to ring rather than to chime.
  if (Platform.OS === 'android') {
    await mod.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: mod.AndroidImportance.HIGH,
    });
    await mod.setNotificationChannelAsync('calls', {
      name: 'Calls',
      importance: mod.AndroidImportance.MAX,
      vibrationPattern: [0, 800, 1600],
    });
  }

  try {
    // The project id is required in SDK 49+; without it the token is issued
    // against the wrong project and silently never arrives.
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

    const { data } = await mod.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return data;
  } catch {
    // Any build without push credentials lands here.
    return null;
  }
}

/** Tells the server this device should receive notifications for this account. */
export async function registerDevice(token: string): Promise<void> {
  await api.post('/notifications/devices', {
    token,
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
  });
}

/**
 * Detaches this device from the signed-in account.
 *
 * Called on sign-out, and it matters: the token belongs to the handset, so
 * leaving it registered would deliver the next person's messages to whoever
 * signs in after them.
 */
export async function unregisterDevice(token: string): Promise<void> {
  await api.delete('/notifications/devices', { data: { token } });
}
