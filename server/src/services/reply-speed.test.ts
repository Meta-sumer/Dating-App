import { describe, expect, it } from 'vitest';

import { MIN_REPLY_SAMPLES, repliesFast } from './reply-speed.service';

/**
 * The badge the design shows on the hero card. It has to be earned from real
 * behaviour — the whole point of replacing the placeholder was that a badge
 * nobody can fail is not information.
 */
describe('repliesFast', () => {
  it('is not awarded before there is enough to judge', () => {
    // Two prompt replies out of two is a perfect ratio and still meaningless.
    expect(repliesFast(2, 2)).toBe(false);
    expect(repliesFast(MIN_REPLY_SAMPLES - 1, MIN_REPLY_SAMPLES - 1)).toBe(false);
  });

  it('is awarded once enough replies are mostly prompt', () => {
    expect(repliesFast(10, 8)).toBe(true);
    expect(repliesFast(MIN_REPLY_SAMPLES, MIN_REPLY_SAMPLES)).toBe(true);
  });

  it('is withheld when most replies are slow', () => {
    expect(repliesFast(10, 3)).toBe(false);
  });

  it('sits exactly on the threshold rather than near it', () => {
    expect(repliesFast(10, 6)).toBe(true);
    expect(repliesFast(10, 5)).toBe(false);
  });

  it('is false for someone who has never replied', () => {
    expect(repliesFast(0, 0)).toBe(false);
  });
});
