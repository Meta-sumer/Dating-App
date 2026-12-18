import { describe, expect, it } from 'vitest';

import { boundingBox, distanceKm } from './geo';

const DELHI = { latitude: 28.6139, longitude: 77.209 };
const BENGALURU = { latitude: 12.9716, longitude: 77.5946 };

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(DELHI, DELHI)).toBeCloseTo(0, 5);
  });

  it('matches the real Delhi–Bengaluru distance', () => {
    // ~1740 km great-circle; a wrong radius or a degrees/radians slip shows up
    // immediately against a known pair.
    expect(distanceKm(DELHI, BENGALURU)).toBeGreaterThan(1700);
    expect(distanceKm(DELHI, BENGALURU)).toBeLessThan(1780);
  });

  it('is symmetric', () => {
    expect(distanceKm(DELHI, BENGALURU)).toBeCloseTo(distanceKm(BENGALURU, DELHI), 6);
  });
});

describe('boundingBox', () => {
  /**
   * The box is a cheap pre-filter before the exact distance check, so it must
   * never be tighter than the radius — a box that clipped a candidate would
   * drop them from the deck before the real check ever ran.
   */
  it('contains a point inside the radius', () => {
    const box = boundingBox(DELHI, 50);
    const near = { latitude: DELHI.latitude + 0.2, longitude: DELHI.longitude + 0.2 };

    expect(distanceKm(DELHI, near)).toBeLessThan(50);
    expect(near.latitude).toBeGreaterThanOrEqual(box.minLat);
    expect(near.latitude).toBeLessThanOrEqual(box.maxLat);
    expect(near.longitude).toBeGreaterThanOrEqual(box.minLng);
    expect(near.longitude).toBeLessThanOrEqual(box.maxLng);
  });

  it('grows with the radius', () => {
    const small = boundingBox(DELHI, 10);
    const large = boundingBox(DELHI, 100);

    expect(large.maxLat).toBeGreaterThan(small.maxLat);
    expect(large.minLat).toBeLessThan(small.minLat);
  });
});
