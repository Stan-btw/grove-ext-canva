/**
 * CanvaCard — crisp, borderless visual reference card supporting:
 * image, typography specimen, color palette, web clip/link, and note.
 *
 * Uses dominant-color placeholder + smooth decode fade-in, plus an optional
 * low-detail LOD mode when zoomed far out on the Infinite Explore canvas.
 */

import React, { useState } from 'react';
import { Globe, Sparkles, Star } from 'lucide-react';
import { cn } from '@grove/ui';
import { isDarkColor } from '../model/colorUtils';
import { getItemMediaSrc } from '../model/persistence';
import type { CanvaItem } from '../model/types';

interface CanvaCardProps {
  item: CanvaItem;
  selected: boolean;
  /** When zoomed way out on Explore canvas, render lightweight dominant-color LOD tile. */
  lowDetail?: boolean;
  showCaption?: boolean;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export const CanvaCard = React.memo(function CanvaCard({
  item,
  selected,
  lowDetail = false,
  showCaption = false,
  onSelect,
  onOpenLightbox,
  onToggleFavorite,
}: CanvaCardProps) {
  const [loaded, setLoaded] = useState(false);
  const mediaSrc = getItemMediaSrc(item, false);
  const darkSurface = isDarkColor(item.dominantColor);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('application/x-canva-item-id', item.id);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  if (lowDetail) {
    return (
      <div
        onClick={(e) => onSelect(item.id, e)}
        onDoubleClick={() => onOpenLightbox(item.id)}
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
      draggable
      onDragStart={handleDragStart}
      onClick={(e) => onSelect(item.id, e)}
      onDoubleClick={() => onOpenLightbox(item.id)}
      title={item.title}
      className={cn(
        'group relative h-full w-full overflow-hidden rounded-[8px] select-none cursor-pointer transition-transform duration-150',
        selected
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

      {/* Top-right AI pending subtle badge */}
      {item.ai?.status === 'pending' ? (
        <div
          title="AI suggestions pending review"
          className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-zinc-950/65 text-zinc-200 backdrop-blur-xs"
        >
          <Sparkles className="h-2.5 w-2.5" />
        </div>
      ) : null}

      {/* Hover caption overlay */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/35 to-transparent px-2.5 pt-5 pb-2 text-[11px] text-zinc-100 transition-opacity duration-150',
          showCaption ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        )}
      >
        <div className="truncate font-medium leading-tight">{item.title}</div>
      </div>
    </div>
  );
});
