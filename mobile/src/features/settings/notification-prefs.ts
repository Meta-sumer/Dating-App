import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'neho.notificationPrefs';

/** The switches the design lists, grouped as it groups them. */
export const NOTIFICATION_GROUPS = [
  {
    title: 'Matches & Chats',
    items: [
      { key: 'newMatches', label: 'New Matches' },
      { key: 'messages', label: 'Messages' },
      { key: 'likes', label: 'Likes' },
      { key: 'replies', label: 'Replies & reactions' },
    ],
  },
  {
    title: 'Compatibility & Insights',
    items: [
      { key: 'compatibility', label: 'Compatibility insights' },
      { key: 'newInsights', label: 'New insights unlocked' },
      { key: 'resilience', label: 'Risk & resilience updates' },
    ],
  },
  {
    title: 'Engagement',
    items: [
      { key: 'reminders', label: 'Stay connected reminders' },
      { key: 'interactions', label: 'Profile interactions' },
    ],
  },
  {
    title: 'Calls & Alerts',
    items: [
      { key: 'calls', label: 'Call notifications' },
      { key: 'vibration', label: 'Vibration' },
      { key: 'sound', label: 'Notification sound' },
    ],
  },
] as const;

export type PrefKey = (typeof NOTIFICATION_GROUPS)[number]['items'][number]['key'];

/** Matches the design's rendering: everything on except these three. */
const DEFAULTS: Record<PrefKey, boolean> = {
  newMatches: true,
  messages: true,
  likes: true,
  replies: false,
  compatibility: true,
  newInsights: true,
  resilience: false,
  reminders: true,
  interactions: true,
  calls: false,
  vibration: false,
  sound: true,
};

/**
 * Notification switches, kept on the device.
 *
 * Local because there is nothing to suppress yet: the app has no
 * `expo-notifications`, no push tokens and no server-side fan-out. Storing the
 * choices now means the flags are already here when push lands; until then they
 * drive this screen and nothing else.
 */
async function read(): Promise<Record<PrefKey, boolean>> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Record<PrefKey, boolean>>;
    // Merged over the defaults so a key added in a later release starts at its
    // intended value rather than `undefined`.
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
  }
}

export function useNotificationPrefs() {
  const [prefs, setPrefs] = useState<Record<PrefKey, boolean>>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    void read().then((value) => {
      if (!alive) return;
      setPrefs(value);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(async (key: PrefKey) => {
    const current = await read();
    const next = { ...current, [key]: !current[key] };
    setPrefs(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  }, []);

  return { prefs, toggle, loaded };
}
