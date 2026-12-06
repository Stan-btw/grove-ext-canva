/**
 * CanvaExploreCanvas — Reflo's signature 2D Infinite Spatial Pan & Zoom Explorer.
 *
 * Features:
 * - Dense 2D balanced masonry tapestry centered at (0, 0)
 * - Hardware-accelerated single-layer `translate3d + scale` transform
 * - Native macOS trackpad 2-finger pan + pinch-to-zoom (toward cursor) + drag-to-pan
 * - Bidirectional sync with the topbar Density/Zoom slider
 * - AABB viewport culling + progressive dominant-color LOD tiles when zoomed far out
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  computeExploreField,
  cullExploreCards,
  densityToExploreZoom,
  exploreZoomToDensity,
} from '../model/layouts';
import type { CanvaItem } from '../model/types';
import { CanvaCard } from './CanvaCard';

interface CanvaExploreCanvasProps {
  items: CanvaItem[];
  density: number;
  onDensitySync: (density: number) => void;
  selectedItemId: string | null;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onClearSelection: () => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const MIN_ZOOM = 0.22;
const MAX_ZOOM = 2.4;

export function CanvaExploreCanvas({
  items,
  density,
  onDensitySync,
  selectedItemId,
  onSelect,
  onClearSelection,
  onOpenLightbox,
  onToggleFavorite,
}: CanvaExploreCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 700 });
  const [cam, setCam] = useState({ panX: 500, panY: 350, zoom: 0.85 });
  const [isPanning, setIsPanning] = useState(false);

  const camRef = useRef(cam);
  camRef.current = cam;
  const lastSliderDensity = useRef(density);
  const didInitialFit = useRef(false);
  const dragState = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originPanX: 0, originPanY: 0 });

  const field = useMemo(() => computeExploreField(items, 224, 10), [items]);

  // Measure viewport dimensions
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitAll = useCallback(() => {
    const { width, height } = size;
    if (field.bounds.width <= 0 || field.bounds.height <= 0 || width <= 0 || height <= 0) {
      setCam({ panX: width / 2, panY: height / 2, zoom: 0.9 });
      return;
    }
    const pad = 48;
    const zx = (width - pad * 2) / field.bounds.width;
    const zy = (height - pad * 2) / field.bounds.height;
    const targetZoom = Math.max(MIN_ZOOM, Math.min(1.15, Math.min(zx, zy)));
    setCam({
      panX: width / 2,
      panY: height / 2,
      zoom: targetZoom,
    });
    const d = exploreZoomToDensity(targetZoom);
    lastSliderDensity.current = d;
    onDensitySync(d);
  }, [field.bounds.height, field.bounds.width, onDensitySync, size]);

  // Initial fit once container is measured
  useEffect(() => {
    if (!didInitialFit.current && size.width > 100 && size.height > 100) {
      didInitialFit.current = true;
      fitAll();
    }
  }, [fitAll, size.height, size.width]);

  // Respond when the user drags the topbar Density/Zoom slider
  useEffect(() => {
    if (density === lastSliderDensity.current) return;
    lastSliderDensity.current = density;
    const targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, densityToExploreZoom(density)));
    setCam((prev) => {
      const cx = size.width / 2;
      const cy = size.height / 2;
      const worldX = (cx - prev.panX) / prev.zoom;
      const worldY = (cy - prev.panY) / prev.zoom;
      return {
        zoom: targetZoom,
        panX: cx - worldX * targetZoom,
        panY: cy - worldY * targetZoom,
      };
    });
  }, [density, size.height, size.width]);

  // Non-passive wheel listener for buttery 2-finger pan + pinch zoom toward cursor
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        // Pinch-to-zoom or Cmd+scroll zooms toward cursor
        const factor = Math.exp(-e.deltaY * 0.008);
        setCam((prev) => {
          const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * factor));
          const worldX = (cursorX - prev.panX) / prev.zoom;
          const worldY = (cursorY - prev.panY) / prev.zoom;
          const d = exploreZoomToDensity(nextZoom);
          if (d !== lastSliderDensity.current) {
            lastSliderDensity.current = d;
            onDensitySync(d);
          }
          return {
            zoom: nextZoom,
            panX: cursorX - worldX * nextZoom,
            panY: cursorY - worldY * nextZoom,
          };
        });
      } else {
        // Trackpad 2-finger pan in X & Y
        setCam((prev) => ({
          ...prev,
          panX: prev.panX - e.deltaX,
          panY: prev.panY - e.deltaY,
        }));
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onDensitySync]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    dragState.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originPanX: camRef.current.panX,
      originPanY: camRef.current.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState.current.active) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    if (!dragState.current.moved && Math.hypot(dx, dy) > 4) {
      dragState.current.moved = true;
      setIsPanning(true);
    }
    if (dragState.current.moved) {
      setCam((prev) => ({
        ...prev,
        panX: dragState.current.originPanX + dx,
        panY: dragState.current.originPanY + dy,
      }));
    }
  };

  const handlePointerUp = () => {
    const wasMoved = dragState.current.moved;
    dragState.current.active = false;
    dragState.current.moved = false;
    setIsPanning(false);
    if (!wasMoved) {
      // Allow normal click propagation to card or background
    }
  };

  const zoomStep = (multiplier: number) => {
    setCam((prev) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * multiplier));
      const cx = size.width / 2;
      const cy = size.height / 2;
      const worldX = (cx - prev.panX) / prev.zoom;
      const worldY = (cy - prev.panY) / prev.zoom;
      const d = exploreZoomToDensity(nextZoom);
      lastSliderDensity.current = d;
      onDensitySync(d);
      return {
        zoom: nextZoom,
        panX: cx - worldX * nextZoom,
        panY: cy - worldY * nextZoom,
      };
    });
  };

  const visibleCards = useMemo(
    () =>
      cullExploreCards(field.cards, {
        panX: cam.panX,
        panY: cam.panY,
        zoom: cam.zoom,
        viewWidth: size.width,
        viewHeight: size.height,
      }),
    [cam.panX, cam.panY, cam.zoom, field.cards, size.height, size.width]
  );

  // Switch to lightweight dominant-color LOD blocks when zoomed far out (Reflo 15s-16s)
  const lowDetail = cam.zoom < 0.34;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClearSelection();
      }}
      className={`relative flex-1 overflow-hidden bg-background select-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Single GPU-accelerated spatial world layer */}
      <div
        style={{
          transform: `translate3d(${cam.panX}px, ${cam.panY}px, 0) scale(${cam.zoom})`,
          transformOrigin: '0 0',
        }}
        className="pointer-events-none absolute top-0 left-0 will-change-transform"
      >
        {visibleCards.map((card) => (
          <div
            key={card.item.id}
            style={{
              position: 'absolute',
              left: `${card.x}px`,
              top: `${card.y}px`,
              width: `${card.width}px`,
              height: `${card.height}px`,
            }}
            className="pointer-events-auto"
          >
            <CanvaCard
              item={card.item}
              selected={selectedItemId === card.item.id}
              lowDetail={lowDetail}
              onSelect={(id, e) => {
                if (dragState.current.moved) return;
                onSelect(id, e);
              }}
              onOpenLightbox={onOpenLightbox}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        ))}
      </div>

      {/* Minimal floating HUD bottom-right */}
      <div className="absolute right-4 bottom-4 z-10 flex items-center gap-1 rounded-lg border border-border/70 bg-card/85 p-1 text-[11px] text-muted-foreground shadow-sm backdrop-blur-md">
        <button
          type="button"
          onClick={() => zoomStep(0.8)}
          title="Zoom out"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span className="w-10 text-center font-mono tabular-nums text-foreground">
          {Math.round(cam.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomStep(1.25)}
          title="Zoom in"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <Plus className="h-3 w-3" />
        </button>
        <div className="mx-0.5 h-3.5 w-px bg-border" />
        <button
          type="button"
          onClick={fitAll}
          title="Fit all cards"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
