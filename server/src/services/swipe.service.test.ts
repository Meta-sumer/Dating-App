import { describe, expect, it } from 'vitest';

import { orderPair } from './swipe.service';

/**
 * The Match invariant from CLAUDE.md: a row always stores `userAId < userBId`,
 * so [a,b] and [b,a] collide on the same unique constraint no matter who
 * swiped second. If this breaks, two people can hold two matches with each
 * other and the whole conversation model splits in half.
 */
describe('orderPair', () => {
  it('sorts a pair regardless of the order given', () => {
    expect(orderPair('a', 'b')).toEqual(['a', 'b']);
    expect(orderPair('b', 'a')).toEqual(['a', 'b']);
  });

  it('produces the same pair from either direction', () => {
    const ids = [
      ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'],
      ['ffffffff-ffff-ffff-ffff-ffffffffffff', '00000000-0000-0000-0000-000000000000'],
    ] as const;

    for (const [x, y] of ids) {
      expect(orderPair(x, y)).toEqual(orderPair(y, x));
    }
  });

  it('always returns the smaller id first', () => {
    const [a, b] = orderPair('zzz', 'aaa');
    expect(a < b).toBe(true);
  });
});
