import { useEffect, useState } from 'react';

import { getSocket } from '@/lib/socket';

interface PresenceChange {
  userId: string;
  online: boolean;
}

/**
 * Live online state for one person.
 *
 * Seeded from whatever the last fetch said, then kept current by
 * `presence:changed`. The seed matters: the socket only reports *transitions*,
 * so a screen opened while someone is already online would otherwise show them
 * as offline until they happened to disconnect.
 */
export function usePresence(userId: string | undefined, initial: boolean): boolean {
  const [online, setOnline] = useState(initial);

  // A fresh fetch is more current than stale local state — for instance after
  // the chat list refetches on focus.
  useEffect(() => setOnline(initial), [initial, userId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !userId) return;

    const onChange = (payload: PresenceChange) => {
      if (payload.userId === userId) setOnline(payload.online);
    };

    socket.on('presence:changed', onChange);
    return () => {
      socket.off('presence:changed', onChange);
    };
  }, [userId]);

  return online;
}

/**
 * The same signal for a list. Kept separate from `usePresence` so a chat list
 * attaches one listener rather than one per row.
 */
export function usePresenceSet(initial: string[]): Set<string> {
  const [online, setOnline] = useState<Set<string>>(() => new Set(initial));

  const seed = initial.join(',');
  useEffect(() => setOnline(new Set(seed ? seed.split(',') : [])), [seed]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onChange = ({ userId, online: isOnline }: PresenceChange) => {
      setOnline((prev) => {
        if (prev.has(userId) === isOnline) return prev;
        const next = new Set(prev);
        if (isOnline) next.add(userId);
        else next.delete(userId);
        return next;
      });
    };

    socket.on('presence:changed', onChange);
    return () => {
      socket.off('presence:changed', onChange);
    };
  }, []);

  return online;
}
