import { describe, expect, it } from 'vitest';

import { straplineFor } from './compatibility.service';
import type { BlueprintFacet, SubFacet } from './facets';

const sub = (key: string, score: number): SubFacet => ({ key, label: key, score, detail: '' });

const facet = (key: string, score: number, subFacets: SubFacet[] = []): BlueprintFacet => ({
  key,
  label: key,
  score,
  weight: 0.25,
  detail: '',
  narrative: { subtitle: '', align: '', differ: '', meaning: '' },
  subFacets,
});

/**
 * The strapline is the one piece of per-pair prose on a tile, so it has to be
 * earned. It names the strongest thing that was actually measured, and stays
 * silent when there is nothing worth naming.
 */
describe('straplineFor', () => {
  it('names the strongest measured sub-facet', () => {
    expect(
      straplineFor([
        facet('mental_synergy', 80, [sub('intellectual_affinity', 90), sub('ego_dynamics', 70)]),
      ]),
    ).toBe('Thinks like you');
  });

  it('does not claim a quality the facet only inferred from a proxy', () => {
    // Physical Chemistry is the mean of lifestyle and proximity. With no
    // lifestyle answers on either side it rests entirely on living close by, so
    // the card must say that and not "Similar lifestyle".
    const proximityOnly = facet('physical_chemistry', 100, [sub('everyday_closeness', 100)]);
    expect(straplineFor([proximityOnly])).toBe('Lives nearby');
  });

  it('lets a strong sub-facet inside a middling facet win', () => {
    const strapline = straplineFor([
      facet('physical_chemistry', 55, [sub('shared_rhythm', 92), sub('everyday_closeness', 18)]),
      facet('mental_synergy', 62, [sub('intellectual_affinity', 62)]),
    ]);
    expect(strapline).toBe('Similar lifestyle');
  });

  it('says nothing when nothing clears the floor', () => {
    expect(
      straplineFor([facet('mental_synergy', 40, [sub('intellectual_affinity', 59)])]),
    ).toBeNull();
  });

  it('says nothing when there are no facets at all', () => {
    expect(straplineFor([])).toBeNull();
  });

  it('says nothing for a dimension with no phrase written for it', () => {
    expect(straplineFor([facet('mental_synergy', 95, [sub('not_a_real_key', 95)])])).toBeNull();
  });

  it('falls back to the facet key when a facet has no sub-facets', () => {
    // Cosmic is scored whole rather than broken down.
    expect(straplineFor([facet('cosmic', 88)])).toBe('Cosmic alignment');
  });

  it('is stable regardless of the order facets arrive in', () => {
    const a = [
      facet('physical_chemistry', 91, [sub('shared_rhythm', 91)]),
      facet('lifepath_alignment', 82, [sub('shared_trajectory', 82)]),
    ];
    expect(straplineFor(a)).toBe(straplineFor([...a].reverse()));
  });
});
