/**
 * Pure zoom- and viewport-scope LOD tier calculation for Canva.
 */

export type MediaLodTier = 'color' | 'micro' | 'compact' | 'thumb' | 'full';

export const LOD_MAX_DIM: Record<Exclude<MediaLodTier, 'color' | 'full'>, number> = {
  micro: 140,
  compact: 280,
  thumb: 480,
};

export function computeMediaLod(params: {
  cardWidth: number;
  cardHeight: number;
  zoom: number;
  dpr: number;
  visibleCount: number;
}): MediaLodTier {
  const { cardWidth, cardHeight, zoom, dpr, visibleCount } = params;
  const displayPx = Math.max(cardWidth, cardHeight) * zoom * dpr;

  if (zoom < 0.24 || visibleCount > 240 || (visibleCount > 140 && displayPx < 80)) {
    return 'color';
  }
  if (displayPx <= 160 || visibleCount > 80) {
    return 'micro';
  }
  if (displayPx <= 320 || visibleCount > 36) {
    return 'compact';
  }
  if (displayPx <= 680 || visibleCount > 12) {
    return 'thumb';
  }
  return 'full';
}
