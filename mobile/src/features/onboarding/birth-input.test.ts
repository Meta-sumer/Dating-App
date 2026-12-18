import { describe, expect, it } from 'vitest';

import { formatDate, formatTime, toIso, toMinutes } from './birth-input';

describe('toIso', () => {
  it('converts DDMMYYYY to the API format', () => {
    expect(toIso('07052000')).toBe('2000-05-07');
    expect(toIso('31122024')).toBe('2024-12-31');
  });

  it('rejects an incomplete date', () => {
    for (const digits of ['', '0705', '0705200']) {
      expect(toIso(digits)).toBeUndefined();
    }
  });

  /**
   * The reason this helper exists at all. `new Date(2000, 1, 31)` silently rolls
   * forward to 2 March, so a naive parser accepts 31 February and stores a
   * birthday nobody has.
   */
  it('rejects dates that do not exist', () => {
    for (const digits of ['31022000', '30022024', '31042000', '00012000', '01132000']) {
      expect(toIso(digits)).toBeUndefined();
    }
  });

  it('accepts 29 February only in a leap year', () => {
    expect(toIso('29022024')).toBe('2024-02-29');
    expect(toIso('29022023')).toBeUndefined();
  });
});

describe('toMinutes', () => {
  it('converts HHMM to minutes past midnight', () => {
    expect(toMinutes('0000')).toBe(0);
    expect(toMinutes('1636')).toBe(16 * 60 + 36);
    expect(toMinutes('2359')).toBe(23 * 60 + 59);
  });

  it('rejects incomplete or impossible times', () => {
    for (const digits of ['', '16', '163', '2400', '1265']) {
      expect(toMinutes(digits)).toBeNull();
    }
  });
});

describe('display formatting', () => {
  it('formats partial input without inventing separators', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('07')).toBe('07');
    expect(formatDate('0705')).toBe('07 / 05');
    expect(formatDate('07052000')).toBe('07 / 05 / 2000');
  });

  it('formats a partial time', () => {
    expect(formatTime('')).toBe('');
    expect(formatTime('16')).toBe('16');
    expect(formatTime('1636')).toBe('16:36');
  });
});
