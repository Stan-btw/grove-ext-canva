/**
 * CanvaLightbox — Reflo-style QuickLook modal overlay (frame_30.jpg).
 *
 * Blurred backdrop, centered high-res preview frame with top bar
 * (title, index counter, zoom out/in, fit, 1:1, favorite, close),
 * and keyboard/click prev-next navigation.
 */

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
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
  index: number;
  total: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavorite: (id: string) => void;
}

export function CanvaLightbox({
  item,
  index,
  total,
  onClose,
  onPrev,
  onNext,
  onToggleFavorite,
}: CanvaLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const fullSrc = getItemMediaSrc(item, true);
  const darkSurface = isDarkColor(item.dominantColor);

  useEffect(() => {
    setZoom(1);
  }, [item.id]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-6 backdrop-blur-2xl animate-in fade-in duration-150"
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
            className="absolute left-4 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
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
            className="absolute right-4 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      ) : null}

      {/* Centered Reflo-style modal frame */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] max-w-[84vw] min-w-[420px] flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-950/95 shadow-2xl"
      >
        {/* Top bar */}
        <div className="flex h-10 flex-shrink-0 items-center justify-between gap-4 border-b border-zinc-800/70 px-3.5 text-[12px] text-zinc-200">
          <div className="min-w-0 flex-1 truncate font-medium">{item.title}</div>

          <div className="flex flex-shrink-0 items-center gap-1 text-zinc-400">
            <span className="mr-2 font-mono text-[11px] tabular-nums">
              {index + 1} / {total}
            </span>

            <button
              type="button"
              title="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.25).toFixed(2))))}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Zoom in"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Fit to frame"
              onClick={() => setZoom(1)}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="100% scale"
              onClick={() => setZoom(1.5)}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Scan className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={item.favorite ? 'Unstar' : 'Star'}
              onClick={() => onToggleFavorite(item.id)}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Star className={cn('h-3.5 w-3.5', item.favorite && 'fill-zinc-100 text-zinc-100')} />
            </button>
            {item.url ? (
              <button
                type="button"
                title="Open URL"
                onClick={() => window.grove?.openUrl?.(item.url!)}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              title="Close (Esc)"
              onClick={onClose}
              className="ml-1 flex h-6 w-6 items-center justify-center rounded hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Media stage */}
        <div className="relative flex flex-1 items-center justify-center overflow-auto bg-zinc-950 p-4">
          {fullSrc ? (
            <img
              src={fullSrc}
              alt={item.title}
              draggable={false}
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
              className="max-h-[76vh] max-w-[78vw] rounded-lg object-contain transition-transform duration-150"
            />
          ) : item.kind === 'typography' ? (
            <div
              className={cn(
                'flex h-[460px] w-[540px] flex-col items-center justify-center rounded-xl p-10',
                darkSurface ? 'text-zinc-50' : 'text-zinc-900'
              )}
              style={{ backgroundColor: item.dominantColor, transform: `scale(${zoom})` }}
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
            <div className="flex h-[380px] w-[560px] flex-col overflow-hidden rounded-xl border border-zinc-800">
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
                'flex max-w-xl min-w-[420px] flex-col gap-3 rounded-xl p-8',
                darkSurface ? 'text-zinc-100' : 'text-zinc-900'
              )}
              style={{ backgroundColor: item.dominantColor }}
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
        </div>
      </div>
    </div>
  );
}
