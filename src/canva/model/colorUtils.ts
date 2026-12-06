/**
 * Color utilities for Canva: Hex/RGB/HSL conversion, relative luminance,
 * perceptual color distance, and hue sorting.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h / 6) * 360, s, l };
}

export function hexToHue(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 999;
  const hsl = rgbToHsl(rgb);
  // Push near-achromatic tones after chromatic hues for pleasant spectrum sorting.
  if (hsl.s < 0.08) return 360 + Math.round(hsl.l * 100);
  return hsl.h;
}

/** Perceived brightness in [0, 1] using Rec.709 luminance weights. */
export function getLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
}

export function isDarkColor(hex: string): boolean {
  return getLuminance(hex) < 0.34;
}

export function isLightColor(hex: string): boolean {
  return getLuminance(hex) > 0.72;
}

/** Weighted Euclidean RGB distance (0 = identical, ~765 = black vs white). */
export function colorDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 999;
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/** Check if an item's dominant color or any palette swatch matches a target color. */
export function matchesColorFilter(
  dominantColor: string,
  palette: string[],
  targetHex: string,
  tolerance = 140
): boolean {
  if (colorDistance(dominantColor, targetHex) <= tolerance) return true;
  return palette.some((hex) => colorDistance(hex, targetHex) <= tolerance);
}

export const QUICK_FILTER_SWATCHES = [
  '#18181b',
  '#71717a',
  '#f4f4f5',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0891b2',
  '#2563eb',
  '#7c3aed',
  '#db2777',
] as const;
