/**
 * Zoom- and viewport-scope-adaptive image resolution (LOD) for Canva.
 *
 * - Computes the appropriate resolution tier ('color' | 'micro' | 'compact' | 'thumb' | 'full')
 *   from card screen size, zoom, DPR, and how many items are simultaneously visible.
 * - Lazily generates and LRU-caches downscaled JPEG blob URLs (140px / 280px / 480px)
 *   for dense/zoomed-out views and formats without Rust thumbnails (e.g. WebP).
 */

import { useEffect, useState } from 'react';
import { LOD_MAX_DIM, type MediaLodTier } from './mediaLod';
import { getItemMediaSrc, resolveAssetUrl } from './persistence';
import type { CanvaItem } from './types';

export { computeMediaLod, LOD_MAX_DIM, type MediaLodTier } from './mediaLod';

const MAX_CACHE_ENTRIES = 450;
const MAX_CONCURRENT_JOBS = 4;

interface CacheEntry {
  url: string;
  isBlob: boolean;
}

const resizedCache = new Map<string, CacheEntry>();
const listeners = new Map<string, Set<() => void>>();
const pendingKeys = new Set<string>();
const jobQueue: Array<{ key: string; sourceUrl: string; maxDim: number }> = [];
let activeJobs = 0;

function touchCache(key: string): CacheEntry | undefined {
  const existing = resizedCache.get(key);
  if (!existing) return undefined;
  resizedCache.delete(key);
  resizedCache.set(key, existing);
  return existing;
}

function setCache(key: string, entry: CacheEntry): void {
  if (resizedCache.has(key)) {
    const prev = resizedCache.get(key);
    if (prev?.isBlob && prev.url !== entry.url) {
      URL.revokeObjectURL(prev.url);
    }
    resizedCache.delete(key);
  }
  resizedCache.set(key, entry);
  while (resizedCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = resizedCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = resizedCache.get(oldestKey);
    if (evicted?.isBlob) {
      URL.revokeObjectURL(evicted.url);
    }
    resizedCache.delete(oldestKey);
  }
}

function notifyKey(key: string): void {
  const subs = listeners.get(key);
  if (!subs) return;
  for (const cb of subs) cb();
}

async function downscaleToBlobUrl(sourceUrl: string, maxDim: number): Promise<CacheEntry> {
  try {
    const resp = await fetch(sourceUrl);
    if (!resp.ok) return { url: sourceUrl, isBlob: false };
    const srcBlob = await resp.blob();
    if (srcBlob.type === 'image/svg+xml' || srcBlob.type === 'image/gif') {
      return { url: sourceUrl, isBlob: false };
    }
    if (typeof createImageBitmap !== 'function') {
      return { url: sourceUrl, isBlob: false };
    }
    const bitmap = await createImageBitmap(srcBlob);
    const maxEdge = Math.max(bitmap.width, bitmap.height);
    if (maxEdge <= maxDim || maxEdge === 0) {
      bitmap.close();
      return { url: sourceUrl, isBlob: false };
    }
    const scale = maxDim / maxEdge;
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { url: sourceUrl, isBlob: false };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const outBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.72)
    );
    if (!outBlob) {
      return { url: sourceUrl, isBlob: false };
    }
    return { url: URL.createObjectURL(outBlob), isBlob: true };
  } catch {
    return { url: sourceUrl, isBlob: false };
  }
}

function pumpQueue(): void {
  while (activeJobs < MAX_CONCURRENT_JOBS && jobQueue.length > 0) {
    // LIFO so cards currently in view get priority over scrolled-past cards
    const job = jobQueue.pop();
    if (!job) break;
    if (!listeners.has(job.key)) {
      pendingKeys.delete(job.key);
      continue;
    }
    activeJobs++;
    void downscaleToBlobUrl(job.sourceUrl, job.maxDim)
      .then((entry) => {
        setCache(job.key, entry);
        notifyKey(job.key);
      })
      .finally(() => {
        pendingKeys.delete(job.key);
        activeJobs--;
        pumpQueue();
      });
  }
}

function isVectorOrAnimated(item: CanvaItem): boolean {
  const ext = item.ext?.toLowerCase();
  return ext === 'svg' || ext === 'gif';
}

export function useAdaptiveMediaSrc(item: CanvaItem, tier: MediaLodTier): string | null {
  const fullSrc = getItemMediaSrc(item, true);
  const thumbSrc = getItemMediaSrc(item, false);
  const hasNativeThumb = Boolean(resolveAssetUrl(item.thumbPath));

  // Direct fast paths: color-only, full-res, inline data/svg/gif, or native 480px thumb in 'thumb' tier
  const directUrl: string | null = (() => {
    if (tier === 'color') return null;
    if (tier === 'full') return fullSrc;
    if (isVectorOrAnimated(item) || item.previewDataUrl) return thumbSrc;
    if (tier === 'thumb' && hasNativeThumb) return thumbSrc;
    return null;
  })();

  const sourceForResize =
    directUrl === null && tier !== 'color' ? thumbSrc : null;
  const maxDim =
    tier !== 'color' && tier !== 'full' ? LOD_MAX_DIM[tier] : 0;
  const cacheKey =
    sourceForResize && maxDim > 0 && (item.width > maxDim || item.height > maxDim || !hasNativeThumb)
      ? `${sourceForResize}@${maxDim}`
      : null;

  const [, setTick] = useState(0);

  useEffect(() => {
    if (!cacheKey || !sourceForResize || maxDim <= 0) return;
    if (touchCache(cacheKey)) return;

    let set = listeners.get(cacheKey);
    if (!set) {
      set = new Set();
      listeners.set(cacheKey, set);
    }
    const onUpdate = () => setTick((t) => t + 1);
    set.add(onUpdate);

    if (!pendingKeys.has(cacheKey)) {
      pendingKeys.add(cacheKey);
      jobQueue.push({ key: cacheKey, sourceUrl: sourceForResize, maxDim });
      pumpQueue();
    }

    return () => {
      const subs = listeners.get(cacheKey);
      if (subs) {
        subs.delete(onUpdate);
        if (subs.size === 0) listeners.delete(cacheKey);
      }
    };
  }, [cacheKey, sourceForResize, maxDim]);

  if (tier === 'color') return null;
  if (directUrl !== null) return directUrl;
  if (!cacheKey) return thumbSrc;
  return touchCache(cacheKey)?.url ?? null;
}
