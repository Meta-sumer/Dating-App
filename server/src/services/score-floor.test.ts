import { describe, expect, it } from 'vitest';

import { measuredSignals } from './compatibility.service';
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
 * The count behind the decision to publish a percentage at all. A facet is a
 * mean over whichever sub-facets could be computed, so counting facets would
 * call a pair well-measured when only one thing about them is actually known.
 */
describe('measuredSignals', () => {
  it('counts sub-facets, not facets', () => {
    const thin = [facet('physical_chemistry', 100, [sub('everyday_closeness', 100)])];
    expect(measuredSignals(thin)).toBe(1);
  });

  it('adds up across facets', () => {
    const rich = [
      facet('mental_synergy', 70, [sub('intellectual_affinity', 70), sub('ego_dynamics', 70)]),
      facet('physical_chemistry', 80, [sub('shared_rhythm', 80), sub('everyday_closeness', 80)]),
    ];
    expect(measuredSignals(rich)).toBe(4);
  });

  it('counts a facet scored whole as one signal', () => {
    // Cosmic has no sub-facets but is a real measurement.
    expect(measuredSignals([facet('cosmic', 88)])).toBe(1);
  });

  it('is zero when nothing was measured', () => {
    expect(measuredSignals([])).toBe(0);
  });
});
