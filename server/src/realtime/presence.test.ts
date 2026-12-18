import { beforeEach, describe, expect, it } from 'vitest';

import {
  addConnection,
  isOnline,
  onlineAmong,
  removeConnection,
  resetPresence,
} from './presence';

const ALICE = 'alice';
const BOB = 'bob';

beforeEach(resetPresence);

/**
 * Presence is refcounted because one person is routinely connected more than
 * once — a phone plus a reloaded dev client. Treating the first disconnect as
 * "went offline" would blink them out while they are still sitting there.
 */
describe('presence', () => {
  it('reports a transition only on the first connection', () => {
    expect(addConnection(ALICE).becameOnline).toBe(true);
    expect(addConnection(ALICE).becameOnline).toBe(false);
  });

  it('stays online while any socket remains', () => {
    addConnection(ALICE);
    addConnection(ALICE);

    expect(removeConnection(ALICE).becameOffline).toBe(false);
    expect(isOnline(ALICE)).toBe(true);

    expect(removeConnection(ALICE).becameOffline).toBe(true);
    expect(isOnline(ALICE)).toBe(false);
  });

  it('does not announce a transition for someone who was never connected', () => {
    // A disconnect can arrive for a handshake that never completed.
    expect(removeConnection(ALICE).becameOffline).toBe(false);
  });

  it('does not go negative and strand a user as permanently offline', () => {
    removeConnection(ALICE);
    removeConnection(ALICE);

    expect(addConnection(ALICE).becameOnline).toBe(true);
    expect(isOnline(ALICE)).toBe(true);
  });

  it('tracks users independently', () => {
    addConnection(ALICE);
    expect(isOnline(BOB)).toBe(false);
    expect(onlineAmong([ALICE, BOB])).toEqual(new Set([ALICE]));
  });

  it('returns an empty set when nobody in the list is connected', () => {
    expect(onlineAmong([ALICE, BOB]).size).toBe(0);
  });
});
