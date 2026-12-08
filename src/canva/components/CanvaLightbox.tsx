/**
 * CanvaLightbox — Sooty-inspired Detail View & QuickLook with:
 * - Top Filmstrip Navigation (neighboring thumbnails + counter)
 * - Zoom percentage readout + wheel zoom + Fit / 1:1 controls
 * - Bottom Floating Action Pill (Rotate L/R, Flip H/V, Reset, 5-Star Rating)
 * - Inspector toggle so details remain accessible alongside the preview
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  PanelRight,
  RotateCcw,
  RotateCw,
  Scan,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '@grove/ui';
import { isDarkColor } from '../model/colorUtils';
import { getItemMediaSrc } from '../model/persistence';
import type { CanvaItem } from '../model/types';

interface CanvaLightboxProps {
  item: CanvaItem;
  items: CanvaItem[];
  index: number;
  total: number;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onSelectItem: (id: string) => void;
  onUpdateRating: (id: string, rating: number) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavorite: (id: string) => void;
}

export function CanvaLightbox({
  item,
  items,
  index,
  total,
  inspectorOpen,
  onToggleInspector,
  onSelectItem,
  onUpdateRating,
  onClose,
  onPrev,
  onNext,
  onToggleFavorite,
}: CanvaLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  const fullSrc = getItemMediaSrc(item, true);
  const darkSurface = isDarkColor(item.dominantColor);
  const rating = item.rating ?? 0;

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
  }, [item.id]);

  // Compute a centered 9-item filmstrip window around the active item
  const filmstrip = useMemo(() => {
    if (items.length <= 1) return [];
    const maxCount = 9;
    const half = Math.floor(maxCount / 2);
    let start = Math.max(0, index - half);
    const end = Math.min(items.length, start + maxCount);
    start = Math.max(0, end - maxCount);
    return items.slice(start, end);
  }, [items, index]);

  const isTransformed = zoom !== 1 || rotation !== 0 || flipH || flipV;

  const transformCss = `scale(${zoom}) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/78 p-5 backdrop-blur-2xl animate-in fade-in duration-150"
    >
      {/* Prev / Next floating arrows */}
      {total > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous reference"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            className="absolute left-4 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/85 text-zinc-200 border border-zinc-700/60 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next reference"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            className="absolute right-4 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/85 text-zinc-200 border border-zinc-700/60 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      ) : null}

      {/* Centered Sooty-style Detail View Frame */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[90vh] w-[88vw] max-w-[1280px] flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-950/95 shadow-2xl animate-in zoom-in-95 duration-200"
      >
        {/* Top bar with Filmstrip + Title + Zoom Readout */}
        <div className="flex h-12 flex-shrink-0 items-center justify-between gap-3 border-b border-zinc-800/70 px-3.5 text-[12px] text-zinc-200 select-none">
          {/* Left: Back/Close + Filmstrip */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              title="Back to gallery (Esc)"
              onClick={onClose}
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            {filmstrip.length > 0 ? (
              <div className="hidden items-center gap-1 rounded-lg bg-zinc-900/90 p-1 sm:flex">
                {filmstrip.map((thumb) => {
                  const active = thumb.id === item.id;
                  const src = getItemMediaSrc(thumb, false);
                  return (
                    <button
                      key={thumb.id}
                      type="button"
                      title={thumb.title}
                      onClick={() => onSelectItem(thumb.id)}
                      className={cn(
                        'relative h-6 w-6 overflow-hidden rounded-[4px] transition-all cursor-pointer',
                        active
                          ? 'ring-2 ring-zinc-100 scale-105 z-10'
                          : 'opacity-55 hover:opacity-100'
                      )}
                      style={{ backgroundColor: thumb.dominantColor }}
                    >
                      {src ? (
                        <img
                          src={src}
                          alt={thumb.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="min-w-0 flex items-center gap-2">
              <span className="truncate font-medium text-zinc-100">{item.title}</span>
              <span className="flex-shrink-0 font-mono text-[11px] tabular-nums text-zinc-500">
                {index + 1} / {total}
              </span>
            </div>
          </div>

          {/* Right: Zoom pill + actions */}
          <div className="flex flex-shrink-0 items-center gap-1 text-zinc-400">
            <div className="mr-1 flex items-center gap-0.5 rounded-lg bg-zinc-900 px-1.5 py-0.5">
              <button
                type="button"
                title="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-11 text-center font-mono text-[11px] tabular-nums text-zinc-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                title="Zoom in"
                onClick={() => setZoom((z) => Math.min(5, Number((z + 0.25).toFixed(2))))}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              title="Fit to frame"
              onClick={() => setZoom(1)}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="200% inspect"
              onClick={() => setZoom((z) => (z === 2 ? 1 : 2))}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Scan className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={item.favorite ? 'Unstar' : 'Star'}
              onClick={() => onToggleFavorite(item.id)}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Star className={cn('h-3.5 w-3.5', item.favorite && 'fill-zinc-100 text-zinc-100')} />
            </button>
            {item.url ? (
              <button
                type="button"
                title="Open URL"
                onClick={() => window.grove?.openUrl?.(item.url!)}
                className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              title="Toggle inspector"
              onClick={onToggleInspector}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer',
                inspectorOpen && 'bg-zinc-800 text-zinc-100'
              )}
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Media stage with wheel zoom */}
        <div
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.15 : -0.15;
              setZoom((z) => Math.max(0.25, Math.min(5, Number((z + delta).toFixed(2)))));
            }
          }}
          className="relative flex flex-1 items-center justify-center overflow-auto bg-zinc-950 p-6"
        >
          {fullSrc ? (
            <img
              src={fullSrc}
              alt={item.title}
              draggable={false}
              style={{ transform: transformCss, transformOrigin: 'center center' }}
              className="max-h-[72vh] max-w-[78vw] rounded-lg object-contain transition-transform duration-200 ease-out"
            />
          ) : item.kind === 'typography' ? (
            <div
              className={cn(
                'flex h-[460px] w-[540px] flex-col items-center justify-center rounded-xl p-10 transition-transform duration-200',
                darkSurface ? 'text-zinc-50' : 'text-zinc-900'
              )}
              style={{ backgroundColor: item.dominantColor, transform: transformCss }}
            >
              <div
                className="text-9xl font-medium tracking-tight"
                style={{ fontFamily: item.fontFamily || 'inherit' }}
              >
                {item.sampleText || 'Aa'}
              </div>
              <div className="mt-6 text-sm opacity-70">{item.fontFamily || item.title}</div>
              {item.notes ? (
                <p className="mt-3 max-w-md text-center text-xs leading-relaxed opacity-60">
                  {item.notes}
                </p>
              ) : null}
            </div>
          ) : item.kind === 'color' ? (
            <div
              className="flex h-[380px] w-[560px] flex-col overflow-hidden rounded-xl border border-zinc-800 transition-transform duration-200"
              style={{ transform: transformCss }}
            >
              <div className="flex flex-1">
                {item.palette.map((hex, i) => (
                  <div
                    key={`${hex}-${i}`}
                    className="flex flex-1 flex-col items-center justify-end pb-4"
                    style={{ backgroundColor: hex }}
                  >
                    <span className="rounded bg-zinc-950/75 px-2 py-0.5 font-mono text-[11px] text-zinc-100">
                      {hex.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'flex max-w-xl min-w-[420px] flex-col gap-3 rounded-xl p-8 transition-transform duration-200',
                darkSurface ? 'text-zinc-100' : 'text-zinc-900'
              )}
              style={{ backgroundColor: item.dominantColor, transform: transformCss }}
            >
              <div className="text-xl font-semibold">{item.title}</div>
              {item.notes ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed opacity-80">
                  {item.notes}
                </p>
              ) : null}
              {item.url ? (
                <div className="pt-2 font-mono text-xs opacity-55">{item.url}</div>
              ) : null}
            </div>
          )}

          {/* Bottom Floating Action Pill (Sooty 0:24–0:26) */}
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-800/90 bg-zinc-900/90 px-2.5 py-1.5 text-zinc-300 shadow-xl backdrop-blur-xl">
            <button
              type="button"
              title="Rotate counter-clockwise"
              onClick={() => setRotation((r) => r - 90)}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Rotate clockwise"
              onClick={() => setRotation((r) => r + 90)}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Flip horizontal"
              onClick={() => setFlipH((v) => !v)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer',
                flipH && 'bg-zinc-800 text-zinc-100'
              )}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Flip vertical"
              onClick={() => setFlipV((v) => !v)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer',
                flipV && 'bg-zinc-800 text-zinc-100'
              )}
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-4 w-px bg-zinc-800" />

            {/* 5-star quick rating */}
            <div className="flex items-center gap-0.5 px-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                  onClick={() => onUpdateRating(item.id, rating === star ? 0 : star)}
                  className="p-0.5 text-zinc-500 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <Star
                    className={cn(
                      'h-3 w-3',
                      star <= rating && 'fill-zinc-100 text-zinc-100'
                    )}
                  />
                </button>
              ))}
            </div>

            {isTransformed ? (
              <>
                <div className="mx-1 h-4 w-px bg-zinc-800" />
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setRotation(0);
                    setFlipH(false);
                    setFlipV(false);
                  }}
                  className="rounded-full px-2 py-0.5 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
                >
                  Reset
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
