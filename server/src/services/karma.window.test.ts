import { describe, expect, it } from 'vitest';

import {
  RECENT_INTEREST_WINDOW_HOURS,
  recentInterestWindow,
  recentInterestWindowStart,
} from './karma.service';

/**
 * Recent Interest is sold by the window, not per liker, so these ids are what a
 * purchase is recorded against. Two properties matter:
 *
 *  - stable within a window, or a user would be charged again mid-window;
 *  - `windowStart` must agree with the id, or an unlock would reveal a
 *    different span than the one that was bought.
 */
describe('recentInterestWindow', () => {
  it('gives the same id for any moment inside one window', () => {
    const early = new Date(Date.UTC(2026, 7, 8, 0, 0, 0));
    const late = new Date(Date.UTC(2026, 7, 8, 11, 59, 59));

    expect(recentInterestWindow(early)).toBe(recentInterestWindow(late));
  });

  it('changes as soon as the window turns over', () => {
    const before = new Date(Date.UTC(2026, 7, 8, 11, 59, 59));
    const after = new Date(Date.UTC(2026, 7, 8, 12, 0, 0));

    expect(recentInterestWindow(before)).not.toBe(recentInterestWindow(after));
  });

  it('splits a day into exactly the advertised number of windows', () => {
    const ids = new Set<string>();
    for (let hour = 0; hour < 24; hour += 1) {
      ids.add(recentInterestWindow(new Date(Date.UTC(2026, 7, 8, hour))));
    }

    expect(ids.size).toBe(24 / RECENT_INTEREST_WINDOW_HOURS);
  });

  it('starts the window at the boundary the id names', () => {
    const at = new Date(Date.UTC(2026, 7, 8, 17, 42, 13));
    const start = recentInterestWindowStart(at);

    expect(start.getTime()).toBeLessThanOrEqual(at.getTime());
    // Same window on both sides, so an unlock covers what it claims to.
    expect(recentInterestWindow(start)).toBe(recentInterestWindow(at));
    expect(start.getUTCMinutes()).toBe(0);
    expect(start.getUTCSeconds()).toBe(0);
  });

  it('never puts a like from the previous window inside this one', () => {
    const at = new Date(Date.UTC(2026, 7, 8, 12, 0, 1));
    const start = recentInterestWindowStart(at);
    const justBefore = new Date(start.getTime() - 1);

    expect(justBefore >= start).toBe(false);
    expect(recentInterestWindow(justBefore)).not.toBe(recentInterestWindow(at));
  });

  /**
   * The id is stored in `Unlock.subjectId`. That column was `@db.Uuid` when this
   * shipped and every request 500'd, so the shape is worth pinning down.
   */
  it('produces a short, non-uuid, sortable id', () => {
    const id = recentInterestWindow(new Date(Date.UTC(2026, 7, 8, 0)));

    expect(id).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}$/);
    expect(id.length).toBeLessThanOrEqual(64);
  });
});
