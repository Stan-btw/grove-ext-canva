/**
 * CanvaCard — crisp, borderless visual reference card supporting:
 * image, typography specimen, color palette, web clip/link, and note.
 *
 * Uses dominant-color placeholder + smooth decode fade-in, plus an optional
 * low-detail LOD mode when zoomed far out on the Infinite Explore canvas.
 */

import React, { useRef, useState } from 'react';
import { Globe, Sparkles, Star } from 'lucide-react';
import { cn } from '@grove/ui';
import { useAdaptiveMediaSrc, type MediaLodTier } from '../model/adaptiveMedia';
import { isDarkColor } from '../model/colorUtils';
import { getItemFormat } from '../model/filters';
import type { CanvaItem, CanvaItemInfoOptions } from '../model/types';

interface CanvaCardProps {
  item: CanvaItem;
  selected: boolean;
  isDragging?: boolean;
  isDropTarget?: boolean;
  /** When zoomed way out on Explore canvas, render lightweight dominant-color LOD tile. */
  lowDetail?: boolean;
  /** Zoom & viewport-scope adaptive resolution tier. */
  lodTier?: MediaLodTier;
  showCaption?: boolean;
  itemInfo?: CanvaItemInfoOptions;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onContextMenuItem?: (item: CanvaItem, e: React.MouseEvent) => void;
  onStartDrag?: (item: CanvaItem, x: number, y: number) => void;
}

export const CanvaCard = React.memo(function CanvaCard({
  item,
  selected,
  isDragging = false,
  isDropTarget = false,
  lowDetail = false,
  lodTier = 'thumb',
  showCaption = false,
  itemInfo,
  onSelect,
  onOpenLightbox,
  onToggleFavorite,
  onContextMenuItem,
  onStartDrag,
}: CanvaCardProps) {
  const [loaded, setLoaded] = useState(false);
  const pointerOrigin = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);
  const mediaSrc = useAdaptiveMediaSrc(item, lowDetail ? 'color' : lodTier);
  const darkSurface = isDarkColor(item.dominantColor);
  const formatLabel = getItemFormat(item);
  const showTitle = itemInfo ? itemInfo.showTitle || showCaption : showCaption;
  const showSubtitle = Boolean(itemInfo?.showSubtitle);
  const showRating = Boolean(itemInfo?.showRating && (item.rating ?? 0) > 0);
  const showTags = Boolean(itemInfo?.showTags && item.tags.length > 0);
  const showColors = Boolean(itemInfo?.showColors && item.palette.length > 0);
  const showBadges = itemInfo ? itemInfo.showBadges : true;
  const hasPersistentFooter = showTitle || showSubtitle || showRating || showTags || showColors;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onStartDrag || e.button !== 0) return;
    pointerOrigin.current = { x: e.clientX, y: e.clientY };
    didDrag.current = false;

    const handleMove = (ev: PointerEvent) => {
      if (!pointerOrigin.current) return;
      const dx = ev.clientX - pointerOrigin.current.x;
      const dy = ev.clientY - pointerOrigin.current.y;
      if (Math.hypot(dx, dy) > 6) {
        didDrag.current = true;
        pointerOrigin.current = null;
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        onStartDrag(item, ev.clientX, ev.clientY);
      }
    };

    const handleUp = () => {
      pointerOrigin.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  if (lowDetail) {
    return (
      <div
        onClick={(e) => onSelect(item.id, e)}
        onDoubleClick={() => onOpenLightbox(item.id)}
        onContextMenu={(e) => {
          if (!onContextMenuItem) return;
          e.preventDefault();
          e.stopPropagation();
          onContextMenuItem(item, e);
        }}
        className={cn(
          'relative h-full w-full overflow-hidden rounded-[6px] transition-shadow',
          selected && 'ring-2 ring-foreground'
        )}
        style={{ backgroundColor: item.dominantColor }}
        title={item.title}
      />
    );
  }

  return (
    <div
      data-canva-card="true"
      data-canva-card-id={item.id}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        if (didDrag.current) {
          didDrag.current = false;
          return;
        }
        onSelect(item.id, e);
      }}
      onDoubleClick={() => onOpenLightbox(item.id)}
      onContextMenu={(e) => {
        if (!onContextMenuItem) return;
        e.preventDefault();
        e.stopPropagation();
        onContextMenuItem(item, e);
      }}
      title={item.title}
      className={cn(
        'group relative h-full w-full overflow-hidden rounded-[8px] select-none cursor-pointer transition-transform duration-150',
        isDragging && 'opacity-45 scale-[0.97]',
        isDropTarget
          ? 'ring-2 ring-foreground/80 scale-[0.97]'
          : selected
            ? 'ring-2 ring-foreground ring-offset-1 ring-offset-background'
            : 'hover:ring-1 hover:ring-foreground/25'
      )}
      style={{ backgroundColor: item.dominantColor }}
    >
      {/* Card content by kind */}
      {(item.kind === 'image' || (item.kind === 'link' && mediaSrc)) && mediaSrc ? (
        <img
          src={mediaSrc}
          alt={item.title}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-200',
            loaded ? 'opacity-100' : 'opacity-0'
          )}
        />
      ) : item.kind === 'typography' ? (
        <div
          className={cn(
            'flex h-full w-full flex-col items-center justify-center p-4',
            darkSurface ? 'text-zinc-50' : 'text-zinc-900'
          )}
        >
          <span
            className="text-6xl font-medium tracking-tight leading-none"
            style={{ fontFamily: item.fontFamily || 'inherit' }}
          >
            {item.sampleText || 'Aa'}
          </span>
          <span className="mt-3 max-w-full truncate text-[10px] opacity-55">
            {item.title}
          </span>
        </div>
      ) : item.kind === 'color' ? (
        <div className="flex h-full w-full flex-col">
          <div className="flex flex-1 w-full">
            {(item.palette.length > 0 ? item.palette : [item.dominantColor]).map((hex, i) => (
              <div
                key={`${hex}-${i}`}
                className="flex-1 h-full"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="flex items-center justify-between bg-zinc-950/75 px-2.5 py-1.5 text-[10px] text-zinc-100 backdrop-blur-xs">
            <span className="truncate font-medium">{item.title}</span>
            <span className="font-mono opacity-70">{item.dominantColor.toUpperCase()}</span>
          </div>
        </div>
      ) : item.kind === 'link' ? (
        <div
          className={cn(
            'flex h-full w-full flex-col justify-between p-3.5',
            darkSurface ? 'text-zinc-100' : 'text-zinc-900'
          )}
        >
          <div className="flex items-center gap-1.5 text-[10px] opacity-60">
            <Globe className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">
              {item.url ? item.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : 'Web Clip'}
            </span>
          </div>
          <div className="my-auto py-1">
            <div className="line-clamp-2 text-[13px] font-semibold leading-snug">{item.title}</div>
            {item.notes ? (
              <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed opacity-65">
                {item.notes}
              </p>
            ) : null}
          </div>
          <div className="truncate font-mono text-[9px] opacity-45">{item.url}</div>
        </div>
      ) : (
        <div
          className={cn(
            'flex h-full w-full flex-col justify-between p-3.5',
            darkSurface ? 'text-zinc-100' : 'text-zinc-900'
          )}
        >
          <div className="line-clamp-2 text-[13px] font-semibold leading-snug">{item.title}</div>
          {item.notes ? (
            <p className="mt-1.5 line-clamp-5 text-[11px] leading-relaxed opacity-70">
              {item.notes}
            </p>
          ) : null}
          <div className="mt-auto pt-2 text-[9px] uppercase tracking-wider opacity-40">Note</div>
        </div>
      )}

      {/* Top-left favorite badge (Reflo-style subtle corner badge) */}
      <button
        type="button"
        aria-label={item.favorite ? 'Remove from starred' : 'Star reference'}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(item.id);
        }}
        className={cn(
          'absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-zinc-950/65 text-zinc-100 backdrop-blur-xs transition-opacity',
          item.favorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
        )}
      >
        <Star
          className={cn(
            'h-3 w-3',
            item.favorite ? 'fill-zinc-100 text-zinc-100' : 'text-zinc-300'
          )}
        />
      </button>

      {/* Top-right badges (AI pending / Format badge) */}
      {showBadges ? (
        <div className="pointer-events-none absolute top-1.5 right-1.5 flex items-center gap-1">
          {item.ai?.status === 'pending' ? (
            <div
              title="AI suggestions pending review"
              className="flex h-5 w-5 items-center justify-center rounded-md bg-zinc-950/65 text-zinc-200 backdrop-blur-xs"
            >
              <Sparkles className="h-2.5 w-2.5" />
            </div>
          ) : null}
          {formatLabel ? (
            <span className="rounded bg-zinc-950/65 px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wide text-zinc-200 opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100">
              {formatLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Caption & Item Info overlay */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-zinc-950/88 via-zinc-950/45 to-transparent px-2.5 pt-6 pb-2 text-[11px] text-zinc-100 transition-opacity duration-150',
          hasPersistentFooter ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0 truncate font-medium leading-tight">{item.title}</div>
          {showRating ? (
            <span className="flex flex-shrink-0 items-center gap-0.5 text-[9px] text-zinc-200">
              {Array.from({ length: item.rating ?? 0 }).map((_, idx) => (
                <Star key={idx} className="h-2.5 w-2.5 fill-zinc-100 text-zinc-100" />
              ))}
            </span>
          ) : null}
        </div>
        {showSubtitle ? (
          <div className="mt-0.5 truncate font-mono text-[9px] text-zinc-300/80">
            {itemInfo?.subtitleMode === 'size'
              ? item.fileSize
                ? `${(item.fileSize / 1024).toFixed(0)} KB`
                : `${item.width}×${item.height}`
              : itemInfo?.subtitleMode === 'format'
                ? formatLabel
                : itemInfo?.subtitleMode === 'date'
                  ? new Date(item.createdAt).toLocaleDateString()
                  : `${item.width}×${item.height} · ${formatLabel}`}
          </div>
        ) : null}
        {showTags ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-zinc-100/15 px-1.5 py-0.5 text-[9px] leading-none text-zinc-100 backdrop-blur-xs"
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
        {showColors ? (
          <div className="mt-1.5 flex items-center gap-1">
            {item.palette.slice(0, 5).map((hex, idx) => (
              <span
                key={`${hex}-${idx}`}
                className="h-2.5 w-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
});
