/**
 * Who is online right now.
 *
 * Held in memory rather than in the database: presence changes on every app
 * switch and is worthless the moment the process holding the socket dies, so
 * persisting it would mostly store lies. `lastActiveAt` on the profile remains
 * the durable record; this is only the live layer on top.
 *
 * **This is per-process.** With more than one API instance each would know only
 * its own connections, and a user connected to instance A would read as offline
 * on instance B. Moving to several instances means backing this with the
 * Socket.IO Redis adapter — until then the single-instance answer is correct.
 */

/** userId -> how many sockets that user currently has open. */
const connections = new Map<string, number>();

/**
 * Refcounted because one person is routinely connected twice — a phone and a
 * reloaded dev client — and treating the first disconnect as "went offline"
 * would flicker them off while they are still there.
 */
export function addConnection(userId: string): { becameOnline: boolean } {
  const next = (connections.get(userId) ?? 0) + 1;
  connections.set(userId, next);
  return { becameOnline: next === 1 };
}

export function removeConnection(userId: string): { becameOffline: boolean } {
  const current = connections.get(userId) ?? 0;
  const next = current - 1;

  if (next <= 0) {
    connections.delete(userId);
    // Only report a transition if there was actually one to lose.
    return { becameOffline: current > 0 };
  }

  connections.set(userId, next);
  return { becameOffline: false };
}

export function isOnline(userId: string): boolean {
  return (connections.get(userId) ?? 0) > 0;
}

/** Filters a list to those currently connected — one pass for a whole screen. */
export function onlineAmong(userIds: string[]): Set<string> {
  return new Set(userIds.filter(isOnline));
}

/** Test seam. Never call from application code. */
export function resetPresence(): void {
  connections.clear();
}
