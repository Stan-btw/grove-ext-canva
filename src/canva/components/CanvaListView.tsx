/**
 * CanvaListView — Sooty-style structured table/list view with sortable columns
 * (Name, Format, Dimensions, Size, Rating, Colors, Tags, Added).
 */

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Star } from 'lucide-react';
import { cn } from '@grove/ui';
import { useAdaptiveMediaSrc } from '../model/adaptiveMedia';
import { getItemFormat } from '../model/filters';
import type { CanvaItem, CanvaSortDir, CanvaSortKey } from '../model/types';

interface CanvaListViewProps {
  items: CanvaItem[];
  sortBy: CanvaSortKey;
  sortDir: CanvaSortDir;
  selectedItemId?: string | null;
  selectedItemIds?: Set<string>;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onClearSelection: () => void;
  onOpenLightbox: (id: string) => void;
  onUpdateRating: (id: string, rating: number) => void;
  onSortColumn: (key: CanvaSortKey) => void;
  onContextMenuItem?: (item: CanvaItem, e: React.MouseEvent) => void;
  onContextMenuBackground?: (e: React.MouseEvent) => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const ROW_HEIGHT = 46;

interface CanvaListRowProps {
  item: CanvaItem;
  selected: boolean;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onOpenLightbox: (id: string) => void;
  onUpdateRating: (id: string, rating: number) => void;
  onContextMenuItem?: (item: CanvaItem, e: React.MouseEvent) => void;
}

const CanvaListRow = React.memo(function CanvaListRow({
  item,
  selected,
  onSelect,
  onOpenLightbox,
  onUpdateRating,
  onContextMenuItem,
}: CanvaListRowProps) {
  const src = useAdaptiveMediaSrc(item, 'micro');
  const fmt = getItemFormat(item);
  const rating = item.rating ?? 0;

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
      style={{ height: `${ROW_HEIGHT}px` }}
      className={cn(
        'grid grid-cols-[minmax(220px,2fr)_72px_104px_82px_96px_90px_96px] items-center gap-3 rounded-lg px-2.5 text-[12px] transition-colors cursor-pointer',
        selected
          ? 'bg-foreground/10 text-foreground'
          : 'text-foreground/90 hover:bg-foreground/[0.04]'
      )}
    >
      {/* Thumbnail + Name */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          className="flex h-8 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-foreground/10"
          style={{ backgroundColor: item.dominantColor }}
        >
          {src ? (
            <img
              src={src}
              alt={item.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-[10px] font-semibold text-white/80">
              {item.kind === 'typography' ? item.sampleText || 'Aa' : fmt.slice(0, 3)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium leading-tight">{item.title}</div>
          {item.tags.length > 0 ? (
            <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
              {item.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}
            </div>
          ) : null}
        </div>
      </div>

      {/* Format */}
      <div>
        <span className="inline-block rounded bg-foreground/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {fmt}
        </span>
      </div>

      {/* Dimensions */}
      <div className="font-mono text-[11px] tabular-nums text-muted-foreground">
        {item.width}×{item.height}
      </div>

      {/* Size */}
      <div className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">
        {formatBytes(item.fileSize)}
      </div>

      {/* Rating */}
      <div
        className="flex items-center gap-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
            onClick={() => onUpdateRating(item.id, rating === star ? 0 : star)}
            className="p-0.5 text-muted-foreground/40 hover:text-foreground transition-colors cursor-pointer"
          >
            <Star
              className={cn(
                'h-2.5 w-2.5',
                star <= rating && 'fill-foreground text-foreground'
              )}
            />
          </button>
        ))}
      </div>

      {/* Palette swatches */}
      <div className="flex items-center gap-1">
        {(item.palette.length > 0 ? item.palette : [item.dominantColor])
          .slice(0, 4)
          .map((hex, i) => (
            <span
              key={`${hex}-${i}`}
              title={hex.toUpperCase()}
              className="h-3 w-3 rounded-full border border-foreground/15"
              style={{ backgroundColor: hex }}
            />
          ))}
      </div>

      {/* Added date */}
      <div className="text-right font-mono text-[10px] tabular-nums text-muted-foreground">
        {new Date(item.createdAt).toLocaleDateString()}
      </div>
    </div>
  );
});

export function CanvaListView({
  items,
  sortBy,
  sortDir,
  selectedItemId,
  selectedItemIds,
  onSelect,
  onClearSelection,
  onOpenLightbox,
  onUpdateRating,
  onSortColumn,
  onContextMenuItem,
  onContextMenuBackground,
}: CanvaListViewProps) {
  const SortIcon = sortDir === 'asc' ? ArrowUp : ArrowDown;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(680);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const updateHeight = () => setViewportHeight(Math.max(240, el.clientHeight));
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setScrollTop(el.scrollTop);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, []);

  const overscanRows = 6;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - overscanRows);
  const endIdx = Math.min(
    items.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + overscanRows
  );
  const visibleRows = items.slice(startIdx, endIdx);
  const topPad = startIdx * ROW_HEIGHT;
  const bottomPad = Math.max(0, (items.length - endIdx) * ROW_HEIGHT);

  const renderHeaderBtn = (label: string, key: CanvaSortKey, alignRight = false) => {
    const active = sortBy === key;
    return (
      <button
        type="button"
        onClick={() => onSortColumn(key)}
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider transition-colors cursor-pointer',
          alignRight && 'ml-auto',
          active ? 'text-foreground' : 'text-muted-foreground/75 hover:text-foreground'
        )}
      >
        <span>{label}</span>
        {active ? <SortIcon className="h-2.5 w-2.5" /> : null}
      </button>
    );
  };

  return (
    <div
      ref={scrollRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClearSelection();
      }}
      onContextMenu={(e) => {
        if (!onContextMenuBackground) return;
        e.preventDefault();
        onContextMenuBackground(e);
      }}
      className="flex-1 overflow-auto bg-background px-3 pb-10 select-none"
    >
      <div className="min-w-[680px]">
        {/* Sticky column header */}
        <div className="sticky top-0 z-10 grid grid-cols-[minmax(220px,2fr)_72px_104px_82px_96px_90px_96px] items-center gap-3 border-b border-border/60 bg-background/95 px-2.5 py-2 backdrop-blur-xs">
          <div>{renderHeaderBtn('Name', 'title')}</div>
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Format
          </div>
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Dimensions
          </div>
          <div className="text-right">{renderHeaderBtn('Size', 'size', true)}</div>
          <div>{renderHeaderBtn('Rating', 'rating')}</div>
          <div>{renderHeaderBtn('Colors', 'hue')}</div>
          <div className="text-right">{renderHeaderBtn('Added', 'newest', true)}</div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border/30">
          {topPad > 0 ? <div style={{ height: `${topPad}px` }} /> : null}
          {visibleRows.map((item) => {
            const selected = selectedItemIds
              ? selectedItemIds.has(item.id)
              : selectedItemId === item.id;
            return (
              <CanvaListRow
                key={item.id}
                item={item}
                selected={selected}
                onSelect={onSelect}
                onOpenLightbox={onOpenLightbox}
                onUpdateRating={onUpdateRating}
                onContextMenuItem={onContextMenuItem}
              />
            );
          })}
          {bottomPad > 0 ? <div style={{ height: `${bottomPad}px` }} /> : null}
        </div>
      </div>
    </div>
  );
}
