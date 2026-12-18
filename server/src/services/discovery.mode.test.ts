import { describe, expect, it } from 'vitest';

import { resolveMode } from './discovery.service';

/**
 * COSMIC is a paid lens. The stored preference outlives the subscription that
 * granted it, so the entitlement — not the saved value — decides.
 */
describe('resolveMode', () => {
  it('grants COSMIC only when the preference and the entitlement agree', () => {
    expect(resolveMode('COSMIC', true)).toBe('COSMIC');
  });

  it('falls back to TERRA when the subscription has lapsed', () => {
    expect(resolveMode('COSMIC', false)).toBe('TERRA');
  });

  it('does not upgrade a TERRA preference just because the user could pay for COSMIC', () => {
    expect(resolveMode('TERRA', true)).toBe('TERRA');
  });

  it('defaults to TERRA when there is no preference row yet', () => {
    expect(resolveMode(null, true)).toBe('TERRA');
    expect(resolveMode(undefined, true)).toBe('TERRA');
  });
});
