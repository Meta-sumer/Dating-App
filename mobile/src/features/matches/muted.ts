import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'neho.mutedMatches';

/**
 * Muted threads, kept on the device.
 *
 * This is deliberately local: there is no notification system yet — no
 * `expo-notifications`, no push tokens, no server-side fan-out — so there is
 * nothing for the server to suppress and no second device to stay in step with.
 * Storing the preference now means the flag is already in place when push lands;
 * until then it drives the UI (the muted icon in the chat list) and nothing else.
 *
 * AsyncStorage rather than SecureStore on purpose: which chats you muted is a
 * preference, not a credential, and SecureStore is comparatively slow.
 */
async function read(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    // A corrupt value must not take the chat list down with it.
    return [];
  }
}

export function useMutedMatches() {
  const [muted, setMuted] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    void read().then((ids) => {
      if (!alive) return;
      setMuted(ids);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(async (matchId: string) => {
    // Re-read rather than trusting state: another screen may have written since
    // this hook mounted, and a stale copy would silently drop that change.
    const current = await read();
    const next = current.includes(matchId)
      ? current.filter((id) => id !== matchId)
      : [...current, matchId];

    setMuted(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next.includes(matchId);
  }, []);

  const isMuted = useCallback((matchId: string) => muted.includes(matchId), [muted]);

  return { muted, isMuted, toggle, loaded };
}
