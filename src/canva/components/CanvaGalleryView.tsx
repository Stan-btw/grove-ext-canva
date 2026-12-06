/**
 * CanvaGalleryView — renders Justified Rows, Masonry Waterfall, and Uniform Grid
 * using our pure geometric layout engines and a ResizeObserver container.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeJustifiedRows,
  computeMasonryLayout,
  computeUniformGrid,
  densityToColWidth,
  densityToRowHeight,
} from '../model/layouts';
import type { CanvaItem, CanvaViewMode } from '../model/types';
import { CanvaCard } from './CanvaCard';

interface CanvaGalleryViewProps {
  items: CanvaItem[];
  viewMode: Exclude<CanvaViewMode, 'explore'>;
  density: number;
  selectedItemId: string | null;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onClearSelection: () => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const GUTTER = 12;

export function CanvaGalleryView({
  items,
  viewMode,
  density,
  selectedItemId,
  onSelect,
  onClearSelection,
  onOpenLightbox,
  onToggleFavorite,
}: CanvaGalleryViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(960);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const inner = Math.max(280, el.clientWidth - GUTTER * 2);
      setContainerWidth(inner);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => {
    if (viewMode === 'justified') {
      const rowHeight = densityToRowHeight(density);
      const { rows, totalHeight } = computeJustifiedRows(items, containerWidth, rowHeight, 8);
      return {
        cards: rows.flatMap((r) => r.cards),
        totalHeight,
      };
    }
    if (viewMode === 'masonry') {
      const colWidth = densityToColWidth(density);
      const res = computeMasonryLayout(items, containerWidth, colWidth, 10);
      return { cards: res.cards, totalHeight: res.height };
    }
    const tileSize = densityToColWidth(density);
    const res = computeUniformGrid(items, containerWidth, tileSize, 12);
    return { cards: res.cards, totalHeight: res.height };
  }, [items, viewMode, density, containerWidth]);

  return (
    <div
      ref={scrollRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClearSelection();
      }}
      className="relative flex-1 overflow-y-auto overflow-x-hidden bg-background px-3 pt-1 pb-10"
    >
      <div
        className="relative w-full"
        style={{ height: `${Math.max(200, layout.totalHeight)}px` }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClearSelection();
        }}
      >
        {layout.cards.map((card) => (
          <div
            key={card.item.id}
            style={{
              position: 'absolute',
              transform: `translate3d(${Math.round(card.x)}px, ${Math.round(card.y)}px, 0)`,
              width: `${Math.round(card.width)}px`,
              height: `${Math.round(card.height)}px`,
            }}
            className="will-change-transform"
          >
            <CanvaCard
              item={card.item}
              selected={selectedItemId === card.item.id}
              showCaption={viewMode === 'grid'}
              onSelect={onSelect}
              onOpenLightbox={onOpenLightbox}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
