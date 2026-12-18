import { describe, expect, it } from 'vitest';

import { chartFor, moonLongitude, julianDay, sunLongitude } from './chart';

const BIRTH = new Date(Date.UTC(2000, 4, 7)); // 7 May 2000

const withoutTime = {
  dateOfBirth: BIRTH,
  birthTimeMinutes: null,
  birthLatitude: null,
  birthLongitude: null,
  birthTzOffsetMinutes: null,
};

const withTime = {
  dateOfBirth: BIRTH,
  // 16:36 local, Delhi, IST.
  birthTimeMinutes: 16 * 60 + 36,
  birthLatitude: 28.6139,
  birthLongitude: 77.209,
  birthTzOffsetMinutes: 330,
};

/**
 * CLAUDE.md is explicit that this file must return `null` for a placement it
 * cannot compute and flag `approximate` when the Moon was placed at local noon
 * — the chips are built to render nothing rather than a guess. These tests
 * exist so a later "helpful" default cannot creep in unnoticed.
 */
describe('chartFor', () => {
  it('reports approximate and no ascendant without a birth time', () => {
    const chart = chartFor(withoutTime);

    expect(chart.precision).toBe('approximate');
    expect(chart.rising).toBeNull();
  });

  it('still gives sun, moon and nakshatra without a time', () => {
    const chart = chartFor(withoutTime);

    // These need only the date, so withholding them would be over-cautious.
    expect(chart.sun).toBeTruthy();
    expect(chart.moon).toBeTruthy();
    expect(chart.nakshatra).toBeTruthy();
  });

  it('reports exact and an ascendant once time and place are known', () => {
    const chart = chartFor(withTime);

    expect(chart.precision).toBe('exact');
    expect(chart.rising).toBeTruthy();
  });

  it('has no ascendant from a time alone, without a place', () => {
    const chart = chartFor({ ...withTime, birthLatitude: null, birthLongitude: null });

    // A rising sign needs somewhere to rise over.
    expect(chart.rising).toBeNull();
  });

  it('puts the pada in 1..4', () => {
    for (const day of [1, 9, 17, 25]) {
      const chart = chartFor({ ...withoutTime, dateOfBirth: new Date(Date.UTC(2000, 0, day)) });
      expect(chart.nakshatraPada).toBeGreaterThanOrEqual(1);
      expect(chart.nakshatraPada).toBeLessThanOrEqual(4);
    }
  });
});

describe('longitudes', () => {
  it('keeps sun and moon inside one turn', () => {
    for (const day of [0, 50, 140, 300]) {
      const jd = julianDay(new Date(Date.UTC(2000, 0, 1 + day)));

      for (const value of [sunLongitude(jd), moonLongitude(jd)]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(360);
      }
    }
  });

  /**
   * The Moon moves ~13.2°/day. This is the guard on the Meeus Table 47.A sign
   * convention CLAUDE.md warns about: mixing `+coefficient·sin(argument)` with
   * the short form's `−1.274·sin(M′−2D)` flips terms and the daily motion stops
   * matching reality.
   */
  it('advances the moon about 13 degrees a day', () => {
    const jd = julianDay(new Date(Date.UTC(2010, 5, 15)));
    const delta = (moonLongitude(jd + 1) - moonLongitude(jd) + 360) % 360;

    expect(delta).toBeGreaterThan(11);
    expect(delta).toBeLessThan(15);
  });

  it('advances the sun about a degree a day', () => {
    const jd = julianDay(new Date(Date.UTC(2010, 5, 15)));
    const delta = (sunLongitude(jd + 1) - sunLongitude(jd) + 360) % 360;

    expect(delta).toBeGreaterThan(0.9);
    expect(delta).toBeLessThan(1.1);
  });
});
