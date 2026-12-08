/**
 * CanvaGalleryView — renders Justified Rows, Masonry Waterfall, Uniform Grid,
 * and an optional Sooty-style Scatter cluster with GPU-accelerated spring
 * layout morphing whenever view mode, density, gap, filters, or sidebar width change.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { computeMediaLod } from '../model/adaptiveMedia';
import {
  computeJustifiedRows,
  computeMasonryLayout,
  computeScatterLayout,
  computeUniformGrid,
  densityToColWidth,
  densityToRowHeight,
} from '../model/layouts';
import type { CanvaItem, CanvaItemInfoOptions, CanvaViewMode } from '../model/types';
import { CanvaCard } from './CanvaCard';

interface CanvaGalleryViewProps {
  items: CanvaItem[];
  viewMode: Exclude<CanvaViewMode, 'explore' | 'list'>;
  density: number;
  gap: number;
  itemInfo: CanvaItemInfoOptions;
  scatterMode?: boolean;
  scatterSeed?: number;
  selectedItemId?: string | null;
  selectedItemIds?: Set<string>;
  draggingItemId?: string | null;
  dropTargetItemId?: string | null;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onClearSelection: () => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onContextMenuItem?: (item: CanvaItem, e: React.MouseEvent) => void;
  onContextMenuBackground?: (e: React.MouseEvent) => void;
  onStartDrag?: (item: CanvaItem, x: number, y: number) => void;
}

const GUTTER = 12;

export function CanvaGalleryView({
  items,
  viewMode,
  density,
  gap,
  itemInfo,
  scatterMode = false,
  scatterSeed = 1,
  selectedItemId,
  selectedItemIds,
  draggingItemId = null,
  dropTargetItemId = null,
  onSelect,
  onClearSelection,
  onOpenLightbox,
  onToggleFavorite,
  onContextMenuItem,
  onContextMenuBackground,
  onStartDrag,
}: CanvaGalleryViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(960);
  const [viewportHeight, setViewportHeight] = useState(720);
  const [scrollTop, setScrollTop] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const inner = Math.max(280, el.clientWidth - GUTTER * 2);
      setContainerWidth(inner);
      setViewportHeight(Math.max(240, el.clientHeight));
    };
    update();
    const raf = requestAnimationFrame(() => setMounted(true));
    const ro = new ResizeObserver(update);
    ro.observe(el);

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        setScrollTop(el.scrollTop);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, []);

  const layout = useMemo(() => {
    if (scatterMode) {
      const targetSize = densityToColWidth(density);
      const res = computeScatterLayout(items, containerWidth, targetSize, scatterSeed);
      return { cards: res.cards, totalHeight: res.height };
    }
    if (viewMode === 'justified') {
      const rowHeight = densityToRowHeight(density);
      const { rows, totalHeight } = computeJustifiedRows(items, containerWidth, rowHeight, gap);
      return {
        cards: rows.flatMap((r) => r.cards),
        totalHeight,
      };
    }
    if (viewMode === 'masonry') {
      const colWidth = densityToColWidth(density);
      const res = computeMasonryLayout(items, containerWidth, colWidth, gap);
      return { cards: res.cards, totalHeight: res.height };
    }
    const tileSize = densityToColWidth(density);
    const res = computeUniformGrid(items, containerWidth, tileSize, gap);
    return { cards: res.cards, totalHeight: res.height };
  }, [items, viewMode, density, gap, containerWidth, scatterMode, scatterSeed]);

  const visibleCards = useMemo(() => {
    const overscan = Math.max(360, viewportHeight * 0.75);
    const minY = scrollTop - overscan;
    const maxY = scrollTop + viewportHeight + overscan;
    return layout.cards.filter(
      (c) =>
        c.item.id === draggingItemId ||
        (c.y + c.height >= minY && c.y <= maxY)
    );
  }, [draggingItemId, layout.cards, scrollTop, viewportHeight]);

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const animateLayout = mounted && visibleCards.length <= 60;
  const springTransition = animateLayout
    ? 'transform 440ms cubic-bezier(0.22, 1, 0.36, 1), width 440ms cubic-bezier(0.22, 1, 0.36, 1), height 440ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease'
    : 'none';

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
      className="relative flex-1 overflow-y-auto overflow-x-hidden bg-background px-3 pt-1 pb-10"
    >
      <div
        className="relative w-full"
        style={{
          height: `${Math.max(200, layout.totalHeight)}px`,
          transition: mounted ? 'height 360ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClearSelection();
        }}
      >
        {visibleCards.map((card) => {
          const isSelected = selectedItemIds
            ? selectedItemIds.has(card.item.id)
            : selectedItemId === card.item.id;
          const rot = card.rotate ? ` rotate(${card.rotate.toFixed(2)}deg)` : '';
          const lodTier = computeMediaLod({
            cardWidth: card.width,
            cardHeight: card.height,
            zoom: 1,
            dpr,
            visibleCount: visibleCards.length,
          });
          return (
            <div
              key={card.item.id}
              style={{
                position: 'absolute',
                transform: `translate3d(${Math.round(card.x)}px, ${Math.round(card.y)}px, 0)${rot}`,
                width: `${Math.round(card.width)}px`,
                height: `${Math.round(card.height)}px`,
                zIndex: isSelected ? 40 : (card.zIndex ?? 1),
                transition: springTransition,
              }}
              className={animateLayout ? 'will-change-transform hover:z-30' : 'hover:z-30'}
            >
              <CanvaCard
                item={card.item}
                selected={isSelected}
                isDragging={draggingItemId === card.item.id}
                isDropTarget={dropTargetItemId === card.item.id}
                lowDetail={lodTier === 'color'}
                lodTier={lodTier}
                showCaption={viewMode === 'grid'}
                itemInfo={itemInfo}
                onSelect={onSelect}
                onOpenLightbox={onOpenLightbox}
                onToggleFavorite={onToggleFavorite}
                onContextMenuItem={onContextMenuItem}
                onStartDrag={onStartDrag}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
