import { describe, expect, it } from 'vitest';
import { createStarterLibrary } from '../model/defaults';
import {
  computeExploreField,
  computeJustifiedRows,
  computeMasonryLayout,
  computeUniformGrid,
  cullExploreCards,
  densityToExploreZoom,
  exploreZoomToDensity,
} from '../model/layouts';

describe('canva layout engines', () => {
  const { items } = createStarterLibrary(1_700_000_000_000);

  it('packs justified rows flush to container width without dropping items', () => {
    const { rows, totalHeight } = computeJustifiedRows(items, 1000, 180, 8);
    const placedCount = rows.reduce((acc, r) => acc + r.cards.length, 0);
    expect(placedCount).toBe(items.length);
    expect(totalHeight).toBeGreaterThan(0);

    // Every non-final row should span container width accurately
    for (const row of rows.slice(0, -1)) {
      const last = row.cards[row.cards.length - 1];
      expect(Math.round(last.x + last.width)).toBe(1000);
    }
  });

  it('distributes items across shortest masonry columns', () => {
    const layout = computeMasonryLayout(items, 900, 200, 10);
    expect(layout.cards).toHaveLength(items.length);
    expect(layout.height).toBeGreaterThan(0);
    // Verify no card exceeds the container right boundary
    for (const card of layout.cards) {
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(901);
    }
  });

  it('creates uniform grid tiles with consistent dimensions', () => {
    const grid = computeUniformGrid(items, 800, 180, 12);
    expect(grid.cards).toHaveLength(items.length);
    const firstW = grid.cards[0].width;
    const firstH = grid.cards[0].height;
    for (const card of grid.cards) {
      expect(card.width).toBeCloseTo(firstW, 2);
      expect(card.height).toBeCloseTo(firstH, 2);
    }
  });

  it('centers the 2D explore tapestry around origin and culls off-screen cards', () => {
    const field = computeExploreField(items, 220, 10);
    expect(field.cards).toHaveLength(items.length);
    expect(field.bounds.minX).toBeLessThan(0);
    expect(field.bounds.maxX).toBeGreaterThan(0);
    expect(field.bounds.minY).toBeLessThan(0);
    expect(field.bounds.maxY).toBeGreaterThan(0);

    // Center viewport sees cards; far-away viewport culls everything
    const centered = cullExploreCards(field.cards, {
      panX: 500,
      panY: 400,
      zoom: 1,
      viewWidth: 1000,
      viewHeight: 800,
    });
    expect(centered.length).toBeGreaterThan(0);

    const farAway = cullExploreCards(
      field.cards,
      { panX: 50_000, panY: 50_000, zoom: 1, viewWidth: 800, viewHeight: 600 },
      0
    );
    expect(farAway).toHaveLength(0);
  });

  it('round-trips explore zoom and density slider cleanly', () => {
    const zoom = densityToExploreZoom(50);
    expect(exploreZoomToDensity(zoom)).toBe(50);
  });
});
