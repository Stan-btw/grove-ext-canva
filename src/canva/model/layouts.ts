/**
 * Pure geometric layout engines for Canva's 4 visual browsing modes:
 *  1. Justified Rows (horizontal aspect-preserving packing, flush edges)
 *  2. Masonry Waterfall (shortest-column vertical packing)
 *  3. Uniform Grid (even responsive tile grid)
 *  4. Explore 2D Field (dense wide-aspect spatial masonry field centered at 0,0
 *     with AABB viewport culling for smooth 60fps infinite pan & zoom)
 */

import type { CanvaItem } from './types';

export interface PlacedCard {
  item: CanvaItem;
  x: number;
  y: number;
  width: number;
  height: number;
  rotate?: number;
  zIndex?: number;
}

export interface JustifiedRow {
  y: number;
  height: number;
  cards: PlacedCard[];
}

export interface LayoutResult {
  cards: PlacedCard[];
  width: number;
  height: number;
}

export function getItemAspect(item: CanvaItem): number {
  const raw = item.width > 0 && item.height > 0 ? item.width / item.height : 1.25;
  return Math.max(0.45, Math.min(2.6, raw));
}

/** Map the 0..100 density slider to a target row height in pixels for Justified view. */
export function densityToRowHeight(density: number): number {
  const clamped = Math.max(0, Math.min(100, density));
  return Math.round(110 + (clamped / 100) * 210);
}

/** Map the 0..100 density slider to a target column width in pixels for Masonry/Grid. */
export function densityToColWidth(density: number): number {
  const clamped = Math.max(0, Math.min(100, density));
  return Math.round(135 + (clamped / 100) * 205);
}

/** Map the 0..100 density slider to zoom scale for Explore canvas (0.28..1.85). */
export function densityToExploreZoom(density: number): number {
  const clamped = Math.max(0, Math.min(100, density));
  return Number((0.28 + (clamped / 100) * 1.57).toFixed(3));
}

export function exploreZoomToDensity(zoom: number): number {
  const norm = (zoom - 0.28) / 1.57;
  return Math.round(Math.max(0, Math.min(100, norm * 100)));
}

/**
 * 1. Justified Horizontal Rows (Reflo 0s–8s).
 * Packs items left-to-right; whenever a row reaches containerWidth it scales
 * proportionally so the row sits flush edge-to-edge without cropping.
 */
export function computeJustifiedRows(
  items: CanvaItem[],
  containerWidth: number,
  targetRowHeight: number,
  gap = 8
): { rows: JustifiedRow[]; totalHeight: number } {
  const usableWidth = Math.max(240, containerWidth);
  const rows: JustifiedRow[] = [];
  let cursorY = 0;

  let current: CanvaItem[] = [];
  let aspectSum = 0;

  const flushRow = (isLast: boolean) => {
    if (current.length === 0) return;
    const totalGaps = gap * (current.length - 1);
    const idealHeight = (usableWidth - totalGaps) / Math.max(0.01, aspectSum);
    // Keep last incomplete row at targetRowHeight so a lone card never blows up full-width.
    const rowHeight = isLast
      ? Math.min(targetRowHeight * 1.15, idealHeight)
      : Math.max(targetRowHeight * 0.65, Math.min(targetRowHeight * 1.45, idealHeight));

    let cursorX = 0;
    const cards: PlacedCard[] = current.map((item, idx) => {
      const aspect = getItemAspect(item);
      let w = rowHeight * aspect;
      if (!isLast && idx === current.length - 1) {
        w = Math.max(40, usableWidth - cursorX);
      }
      const placed: PlacedCard = {
        item,
        x: cursorX,
        y: cursorY,
        width: w,
        height: rowHeight,
      };
      cursorX += w + gap;
      return placed;
    });

    rows.push({ y: cursorY, height: rowHeight, cards });
    cursorY += rowHeight + gap;
    current = [];
    aspectSum = 0;
  };

  for (const item of items) {
    const aspect = getItemAspect(item);
    current.push(item);
    aspectSum += aspect;
    const projectedWidth = aspectSum * targetRowHeight + gap * (current.length - 1);
    if (projectedWidth >= usableWidth) {
      flushRow(false);
    }
  }
  flushRow(true);

  return { rows, totalHeight: Math.max(0, cursorY - gap) };
}

/**
 * 2. Masonry Waterfall Columns (Reflo 9s–15s).
 * Always places the next card into the shortest column.
 */
export function computeMasonryLayout(
  items: CanvaItem[],
  containerWidth: number,
  targetColWidth: number,
  gap = 10
): LayoutResult {
  const usableWidth = Math.max(240, containerWidth);
  const colCount = Math.max(2, Math.floor((usableWidth + gap) / (targetColWidth + gap)));
  const colWidth = (usableWidth - gap * (colCount - 1)) / colCount;
  const colHeights = new Array<number>(colCount).fill(0);
  const cards: PlacedCard[] = [];

  for (const item of items) {
    let bestCol = 0;
    for (let c = 1; c < colCount; c++) {
      if (colHeights[c] < colHeights[bestCol]) bestCol = c;
    }
    const aspect = getItemAspect(item);
    const height = Math.round(colWidth / aspect);
    cards.push({
      item,
      x: bestCol * (colWidth + gap),
      y: colHeights[bestCol],
      width: colWidth,
      height,
    });
    colHeights[bestCol] += height + gap;
  }

  const maxH = colHeights.length ? Math.max(...colHeights) - gap : 0;
  return { cards, width: usableWidth, height: Math.max(0, maxH) };
}

/**
 * 3. Uniform Grid.
 */
export function computeUniformGrid(
  items: CanvaItem[],
  containerWidth: number,
  targetTileSize: number,
  gap = 12
): LayoutResult {
  const usableWidth = Math.max(240, containerWidth);
  const colCount = Math.max(2, Math.floor((usableWidth + gap) / (targetTileSize + gap)));
  const tileWidth = (usableWidth - gap * (colCount - 1)) / colCount;
  const tileHeight = Math.round(tileWidth * 0.85);

  const cards: PlacedCard[] = items.map((item, idx) => {
    const col = idx % colCount;
    const row = Math.floor(idx / colCount);
    return {
      item,
      x: col * (tileWidth + gap),
      y: row * (tileHeight + gap),
      width: tileWidth,
      height: tileHeight,
    };
  });

  const rows = Math.ceil(items.length / colCount);
  const height = rows > 0 ? rows * tileHeight + (rows - 1) * gap : 0;
  return { cards, width: usableWidth, height };
}

/**
 * 4. Explore 2D Infinite Spatial Field (Reflo 15s–34s).
 * Computes a dense, balanced multi-column masonry tapestry centered around (0, 0)
 * so the user can zoom way out to see the entire visual wall or pan freely in X & Y.
 */
export function computeExploreField(
  items: CanvaItem[],
  cardWidth = 220,
  gap = 10
): {
  cards: PlacedCard[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
} {
  if (items.length === 0) {
    return {
      cards: [],
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
    };
  }

  // Pick a column count that yields a pleasant ~16:10 tapestry aspect ratio.
  const colCount = Math.max(3, Math.min(20, Math.ceil(Math.sqrt(items.length * 1.55))));
  const colHeights = new Array<number>(colCount).fill(0);
  const rawCards: PlacedCard[] = [];

  for (const item of items) {
    let bestCol = 0;
    for (let c = 1; c < colCount; c++) {
      if (colHeights[c] < colHeights[bestCol]) bestCol = c;
    }
    const aspect = getItemAspect(item);
    const h = Math.round(cardWidth / aspect);
    rawCards.push({
      item,
      x: bestCol * (cardWidth + gap),
      y: colHeights[bestCol],
      width: cardWidth,
      height: h,
    });
    colHeights[bestCol] += h + gap;
  }

  const totalWidth = colCount * cardWidth + (colCount - 1) * gap;
  const totalHeight = Math.max(0, Math.max(...colHeights) - gap);
  const offsetX = -totalWidth / 2;
  const offsetY = -totalHeight / 2;

  const cards = rawCards.map((c) => ({
    ...c,
    x: c.x + offsetX,
    y: c.y + offsetY,
  }));

  return {
    cards,
    bounds: {
      minX: offsetX,
      minY: offsetY,
      maxX: offsetX + totalWidth,
      maxY: offsetY + totalHeight,
      width: totalWidth,
      height: totalHeight,
    },
  };
}

/** Fast AABB viewport culling in world coordinates with overscan margin. */
export function cullExploreCards(
  cards: PlacedCard[],
  viewport: { panX: number; panY: number; zoom: number; viewWidth: number; viewHeight: number },
  overscanPx = 320
): PlacedCard[] {
  const { panX, panY, zoom, viewWidth, viewHeight } = viewport;
  const safeZoom = Math.max(0.05, zoom);
  const minX = (-panX - overscanPx) / safeZoom;
  const maxX = (viewWidth - panX + overscanPx) / safeZoom;
  const minY = (-panY - overscanPx) / safeZoom;
  const maxY = (viewHeight - panY + overscanPx) / safeZoom;

  return cards.filter(
    (c) => c.x + c.width >= minX && c.x <= maxX && c.y + c.height >= minY && c.y <= maxY
  );
}

/**
 * 5. Scatter / Spatial Pile Preview (Sooty-style organic cluster).
 * Deterministic phyllotaxis spiral centered in the viewport so cards fly out
 * from Masonry/Justified/Grid into a playful overlapping pile and morph back cleanly.
 */
export function computeScatterLayout(
  items: CanvaItem[],
  containerWidth: number,
  targetSize: number,
  seed = 1
): LayoutResult {
  const usableWidth = Math.max(320, containerWidth);
  const cx = usableWidth / 2;
  const baseCardW = Math.max(120, Math.min(240, targetSize * 0.92));
  const goldenAngle = 2.399963229728653;
  const spread = Math.max(34, Math.min(68, usableWidth / Math.max(6, Math.sqrt(items.length) * 2.1)));

  const raw: PlacedCard[] = items.map((item, i) => {
    const aspect = getItemAspect(item);
    const w = Math.round(baseCardW * (aspect > 1.2 ? 1.08 : 0.94));
    const h = Math.round(w / aspect);
    const radius = spread * Math.sqrt(i + 0.5);
    const angle = i * goldenAngle + seed * 0.7;
    const x = cx + Math.cos(angle) * radius * 1.25 - w / 2;
    const y = Math.sin(angle) * radius * 0.88 - h / 2;
    const hash = ((i * 2654435761) ^ (seed * 31)) >>> 0;
    const rotate = ((hash % 11) - 5) * 0.7;
    return { item, x, y, width: w, height: h, rotate, zIndex: i + 1 };
  });

  let minY = 0;
  let maxY = 400;
  for (const c of raw) {
    if (c.y < minY) minY = c.y;
    if (c.y + c.height > maxY) maxY = c.y + c.height;
  }
  const shiftY = -minY + 32;
  const cards = raw.map((c) => ({
    ...c,
    x: Math.max(12, Math.min(usableWidth - c.width - 12, c.x)),
    y: c.y + shiftY,
  }));

  return {
    cards,
    width: usableWidth,
    height: Math.max(440, maxY + shiftY + 48),
  };
}
