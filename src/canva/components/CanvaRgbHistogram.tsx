/**
 * CanvaRgbHistogram — Sooty-style RGB & Luminance histogram (Image 3) with
 * interactive channel selector buttons (RGB, Luminance, Red, Green, Blue)
 * and clipped shadows/highlights + statistical readouts.
 */

import React, { useEffect, useState } from 'react';
import { cn } from '@grove/ui';

type HistogramChannel = 'rgb' | 'luma' | 'r' | 'g' | 'b';

interface HistogramData {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
  clippedShadows: number;
  clippedHighlights: number;
  mean: number;
  stdDev: number;
  median: number;
  pixels: number;
}

interface CanvaRgbHistogramProps {
  src: string | null;
  width: number;
  height: number;
}

const BINS = 64;

function buildAreaPath(bins: number[], maxVal: number, w: number, h: number): string {
  if (bins.length === 0 || maxVal <= 0) return '';
  const step = w / (bins.length - 1);
  let d = `M 0 ${h}`;
  for (let i = 0; i < bins.length; i++) {
    const x = i * step;
    const y = h - (bins[i] / maxVal) * (h - 4);
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${w} ${h} Z`;
  return d;
}

export function CanvaRgbHistogram({ src, width, height }: CanvaRgbHistogramProps) {
  const [data, setData] = useState<HistogramData | null>(null);
  const [channel, setChannel] = useState<HistogramChannel>('rgb');

  useEffect(() => {
    if (!src) {
      setData(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const sampleW = 128;
        const sampleH = 128;
        const canvas = document.createElement('canvas');
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const { data: px } = ctx.getImageData(0, 0, sampleW, sampleH);

        const rBins = new Array<number>(BINS).fill(0);
        const gBins = new Array<number>(BINS).fill(0);
        const bBins = new Array<number>(BINS).fill(0);
        const lBins = new Array<number>(BINS).fill(0);
        const lumaCounts = new Uint32Array(256);

        let total = 0;
        let shadows = 0;
        let highlights = 0;
        let lumaSum = 0;
        let lumaSqSum = 0;

        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 16) continue;
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const l = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
          rBins[Math.min(BINS - 1, r >> 2)]++;
          gBins[Math.min(BINS - 1, g >> 2)]++;
          bBins[Math.min(BINS - 1, b >> 2)]++;
          lBins[Math.min(BINS - 1, l >> 2)]++;
          lumaCounts[l]++;
          if (l <= 4) shadows++;
          if (l >= 251) highlights++;
          lumaSum += l;
          lumaSqSum += l * l;
          total++;
        }

        if (total === 0) return;
        const mean = lumaSum / total;
        const variance = Math.max(0, lumaSqSum / total - mean * mean);
        const stdDev = Math.sqrt(variance);

        let accum = 0;
        let median = 128;
        const half = total / 2;
        for (let v = 0; v < 256; v++) {
          accum += lumaCounts[v];
          if (accum >= half) {
            median = v;
            break;
          }
        }

        setData({
          r: rBins,
          g: gBins,
          b: bBins,
          luma: lBins,
          clippedShadows: (shadows / total) * 100,
          clippedHighlights: (highlights / total) * 100,
          mean,
          stdDev,
          median,
          pixels: Math.max(total, width * height),
        });
      } catch {
        setData(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setData(null);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, width, height]);

  if (!data) return null;

  const activeBins =
    channel === 'r'
      ? data.r
      : channel === 'g'
        ? data.g
        : channel === 'b'
          ? data.b
          : channel === 'luma'
            ? data.luma
            : [...data.r, ...data.g, ...data.b];
  const sortedVals = [...activeBins].sort((a, b) => a - b);
  const maxVal = Math.max(1, sortedVals[Math.floor(sortedVals.length * 0.96)] ?? 1);

  return (
    <div className="rounded-xl bg-foreground/[0.04] p-2.5 space-y-2">
      {/* Header + 5 Channel Dots (Image 3) */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-foreground/80">Histogram</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="RGB composite"
            onClick={() => setChannel('rgb')}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full transition-all cursor-pointer',
              channel === 'rgb' ? 'ring-1.5 ring-foreground bg-foreground/10' : 'opacity-65 hover:opacity-100'
            )}
          >
            <span
              className="h-3 w-3 rounded-full"
              style={{
                background: 'conic-gradient(#ef4444 0deg 120deg, #22c55e 120deg 240deg, #3b82f6 240deg 360deg)',
              }}
            />
          </button>

          <button
            type="button"
            title="Luminance"
            onClick={() => setChannel('luma')}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full transition-all cursor-pointer',
              channel === 'luma' ? 'ring-1.5 ring-foreground bg-foreground/10' : 'opacity-65 hover:opacity-100'
            )}
          >
            <span
              className="h-3 w-3 rounded-full border border-foreground/50"
              style={{
                background: 'linear-gradient(90deg, #fafafa 50%, #18181b 50%)',
              }}
            />
          </button>

          <button
            type="button"
            title="Red channel"
            onClick={() => setChannel('r')}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full transition-all cursor-pointer',
              channel === 'r' ? 'ring-1.5 ring-foreground bg-foreground/10' : 'opacity-65 hover:opacity-100'
            )}
          >
            <span className="h-3 w-3 rounded-full bg-red-500" />
          </button>

          <button
            type="button"
            title="Green channel"
            onClick={() => setChannel('g')}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full transition-all cursor-pointer',
              channel === 'g' ? 'ring-1.5 ring-foreground bg-foreground/10' : 'opacity-65 hover:opacity-100'
            )}
          >
            <span className="h-3 w-3 rounded-full bg-green-500" />
          </button>

          <button
            type="button"
            title="Blue channel"
            onClick={() => setChannel('b')}
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-full transition-all cursor-pointer',
              channel === 'b' ? 'ring-1.5 ring-foreground bg-foreground/10' : 'opacity-65 hover:opacity-100'
            )}
          >
            <span className="h-3 w-3 rounded-full bg-blue-500" />
          </button>
        </div>
      </div>

      {/* SVG Curve */}
      <div className="overflow-hidden rounded-lg bg-zinc-950/90 p-1.5">
        <svg viewBox="0 0 240 64" className="h-[64px] w-full overflow-visible">
          {(channel === 'rgb' || channel === 'luma') ? (
            <path
              d={buildAreaPath(data.luma, maxVal, 240, 64)}
              fill={channel === 'luma' ? 'rgba(244,244,245,0.55)' : 'rgba(255,255,255,0.14)'}
            />
          ) : null}
          {(channel === 'rgb' || channel === 'r') ? (
            <path
              d={buildAreaPath(data.r, maxVal, 240, 64)}
              fill={channel === 'r' ? 'rgba(239,68,68,0.68)' : 'rgba(239,68,68,0.42)'}
              style={{ mixBlendMode: 'screen' }}
            />
          ) : null}
          {(channel === 'rgb' || channel === 'g') ? (
            <path
              d={buildAreaPath(data.g, maxVal, 240, 64)}
              fill={channel === 'g' ? 'rgba(34,197,94,0.68)' : 'rgba(34,197,94,0.42)'}
              style={{ mixBlendMode: 'screen' }}
            />
          ) : null}
          {(channel === 'rgb' || channel === 'b') ? (
            <path
              d={buildAreaPath(data.b, maxVal, 240, 64)}
              fill={channel === 'b' ? 'rgba(59,130,246,0.72)' : 'rgba(59,130,246,0.46)'}
              style={{ mixBlendMode: 'screen' }}
            />
          ) : null}
        </svg>

        <div className="mt-1.5 space-y-0.5 border-t border-zinc-800/80 pt-1.5 font-mono text-[9.5px] text-zinc-400">
          <div className="flex justify-between">
            <span>Clipped shadows</span>
            <span className="tabular-nums text-zinc-200">{data.clippedShadows.toFixed(2)}%</span>
          </div>
          <div className="flex justify-between">
            <span>Clipped highlights</span>
            <span className="tabular-nums text-zinc-200">{data.clippedHighlights.toFixed(2)}%</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1">
            <div className="flex justify-between">
              <span>Mean</span>
              <span className="tabular-nums text-zinc-200">{data.mean.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span>Std Dev</span>
              <span className="tabular-nums text-zinc-200">{data.stdDev.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span>Median</span>
              <span className="tabular-nums text-zinc-200">{data.median}</span>
            </div>
            <div className="flex justify-between">
              <span>Pixels</span>
              <span className="tabular-nums text-zinc-200">{data.pixels.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
