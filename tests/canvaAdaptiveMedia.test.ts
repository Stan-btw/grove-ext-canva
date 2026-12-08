import { describe, expect, it } from 'vitest';
import { computeMediaLod } from '../src/canva/model/mediaLod';

describe('computeMediaLod', () => {
  it('switches to color blocks when zoomed way out or too many cards in view', () => {
    expect(
      computeMediaLod({ cardWidth: 200, cardHeight: 200, zoom: 0.2, dpr: 2, visibleCount: 40 })
    ).toBe('color');
    expect(
      computeMediaLod({ cardWidth: 200, cardHeight: 200, zoom: 0.5, dpr: 2, visibleCount: 250 })
    ).toBe('color');
  });

  it('uses micro or compact tiers when cards are small or many are visible', () => {
    expect(
      computeMediaLod({ cardWidth: 70, cardHeight: 70, zoom: 1, dpr: 2, visibleCount: 20 })
    ).toBe('micro');
    expect(
      computeMediaLod({ cardWidth: 140, cardHeight: 140, zoom: 1, dpr: 2, visibleCount: 25 })
    ).toBe('compact');
    expect(
      computeMediaLod({ cardWidth: 250, cardHeight: 250, zoom: 1, dpr: 2, visibleCount: 90 })
    ).toBe('micro');
  });

  it('uses standard thumb for normal gallery cards and promotes to full when zoomed in on few cards', () => {
    expect(
      computeMediaLod({ cardWidth: 220, cardHeight: 220, zoom: 1, dpr: 2, visibleCount: 20 })
    ).toBe('thumb');
    expect(
      computeMediaLod({ cardWidth: 400, cardHeight: 400, zoom: 1, dpr: 2, visibleCount: 8 })
    ).toBe('full');
  });
});
