/**
 * CanvaBoardCanvas — Freeform Spatial Moodboard view + All Boards gallery.
 *
 * Lets the user curate references from their library onto an infinite 2D board,
 * drag cards freely, resize from bottom-right corners, add quick sticky notes,
 * pan & zoom with trackpad/drag, and double-click to QuickLook.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard, Maximize2, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { cn } from '@grove/ui';
import type { CanvaBoard, CanvaBoardPlacement, CanvaItem } from '../model/types';
import { CanvaCard } from './CanvaCard';

interface CanvaAllBoardsViewProps {
  boards: CanvaBoard[];
  itemsById: Map<string, CanvaItem>;
  onOpenBoard: (boardId: string) => void;
  onCreateBoard: () => void;
  onDeleteBoard: (boardId: string) => void;
}

export function CanvaAllBoardsView({
  boards,
  itemsById,
  onOpenBoard,
  onCreateBoard,
  onDeleteBoard,
}: CanvaAllBoardsViewProps) {
  return (
    <div className="flex-1 overflow-y-auto bg-background p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {boards.map((board) => {
          const previewItems = board.placements
            .map((p) => (p.itemId ? itemsById.get(p.itemId) : undefined))
            .filter((x): x is CanvaItem => Boolean(x))
            .slice(0, 4);
          return (
            <div
              key={board.id}
              onClick={() => onOpenBoard(board.id)}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card transition-colors hover:border-foreground/30 cursor-pointer"
            >
              <div className="grid h-40 grid-cols-2 grid-rows-2 gap-1 bg-foreground/[0.03] p-1.5">
                {[0, 1, 2, 3].map((slot) => {
                  const item = previewItems[slot];
                  return (
                    <div
                      key={slot}
                      className="overflow-hidden rounded-md bg-foreground/[0.05]"
                      style={item ? { backgroundColor: item.dominantColor } : undefined}
                    >
                      {item?.previewDataUrl ? (
                        <img
                          src={item.previewDataUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-foreground">
                    {board.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {board.placements.length} {board.placements.length === 1 ? 'card' : 'cards'}
                  </div>
                </div>
                <button
                  type="button"
                  title="Delete board"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteBoard(board.id);
                  }}
                  className="hidden h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground group-hover:flex"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onCreateBoard}
          className="flex h-[214px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground transition-colors cursor-pointer"
        >
          <LayoutDashboard className="h-5 w-5 opacity-70" />
          <span className="text-[12px] font-medium">New Moodboard</span>
        </button>
      </div>
    </div>
  );
}

interface CanvaBoardCanvasProps {
  board: CanvaBoard;
  allItems: CanvaItem[];
  itemsById: Map<string, CanvaItem>;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onOpenLightbox: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onContextMenuItem?: (item: CanvaItem, e: React.MouseEvent) => void;
  onUpdateBoard: (boardId: string, updater: (b: CanvaBoard) => CanvaBoard, recordUndo?: boolean) => void;
  onAddItemToBoard: (boardId: string, itemId: string, pos?: { x: number; y: number }) => void;
}

export function CanvaBoardCanvas({
  board,
  allItems,
  itemsById,
  selectedItemId,
  onSelectItem,
  onOpenLightbox,
  onToggleFavorite,
  onContextMenuItem,
  onUpdateBoard,
  onAddItemToBoard,
}: CanvaBoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState({ panX: 480, panY: 340, zoom: 1 });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activePlacementId, setActivePlacementId] = useState<string | null>(null);

  const dragRef = useRef<{
    mode: 'pan' | 'card' | 'resize' | null;
    placementId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  }>({ mode: null, startX: 0, startY: 0, origX: 0, origY: 0, origW: 0, origH: 0 });

  // Center board on mount/switch
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setCam({ panX: el.clientWidth / 2, panY: el.clientHeight / 2, zoom: 0.95 });
  }, [board.id]);

  // Smooth trackpad pan + pinch zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.008);
        setCam((prev) => {
          const nextZoom = Math.max(0.25, Math.min(2.5, prev.zoom * factor));
          const wx = (cx - prev.panX) / prev.zoom;
          const wy = (cy - prev.panY) / prev.zoom;
          return { zoom: nextZoom, panX: cx - wx * nextZoom, panY: cy - wy * nextZoom };
        });
      } else {
        setCam((prev) => ({ ...prev, panX: prev.panX - e.deltaX, panY: prev.panY - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const fitBoard = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setCam({ panX: el.clientWidth / 2, panY: el.clientHeight / 2, zoom: 0.95 });
  }, []);

  const addStickyNote = () => {
    const maxZ = board.placements.reduce((m, p) => Math.max(m, p.zIndex), 0);
    const sticky: CanvaBoardPlacement = {
      id: `bp_${Date.now().toString(36)}`,
      x: -110 + (board.placements.length % 5) * 24,
      y: -80 + (board.placements.length % 5) * 24,
      width: 220,
      height: 150,
      zIndex: maxZ + 1,
      stickyTitle: 'Moodboard Note',
      stickyBody: 'Write direction, typography notes, or references here…',
    };
    onUpdateBoard(board.id, (b) => ({ ...b, placements: [...b.placements, sticky] }));
    setActivePlacementId(sticky.id);
  };

  const removePlacement = (placementId: string) => {
    onUpdateBoard(board.id, (b) => ({
      ...b,
      placements: b.placements.filter((p) => p.id !== placementId),
    }));
    if (activePlacementId === placementId) setActivePlacementId(null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d.mode) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.mode === 'pan') {
      setCam((prev) => ({ ...prev, panX: d.origX + dx, panY: d.origY + dy }));
    } else if (d.mode === 'card' && d.placementId) {
      const wx = d.origX + dx / cam.zoom;
      const wy = d.origY + dy / cam.zoom;
      onUpdateBoard(
        board.id,
        (b) => ({
          ...b,
          placements: b.placements.map((p) =>
            p.id === d.placementId ? { ...p, x: Math.round(wx), y: Math.round(wy) } : p
          ),
        }),
        false
      );
    } else if (d.mode === 'resize' && d.placementId) {
      const nextW = Math.max(120, Math.round(d.origW + dx / cam.zoom));
      const nextH = Math.max(90, Math.round(d.origH + dy / cam.zoom));
      onUpdateBoard(
        board.id,
        (b) => ({
          ...b,
          placements: b.placements.map((p) =>
            p.id === d.placementId ? { ...p, width: nextW, height: nextH } : p
          ),
        }),
        false
      );
    }
  };

  const endDrag = () => {
    dragRef.current.mode = null;
  };

  const sortedPlacements = useMemo(
    () => [...board.placements].sort((a, b) => a.zIndex - b.zIndex),
    [board.placements]
  );

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return;
        setActivePlacementId(null);
        onSelectItem(null);
        dragRef.current = {
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origX: cam.panX,
          origY: cam.panY,
          origW: 0,
          origH: 0,
        };
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="relative flex-1 overflow-hidden bg-background select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle, color-mix(in srgb, var(--foreground) 12%, transparent) 1px, transparent 1px)',
        backgroundSize: `${Math.round(24 * cam.zoom)}px ${Math.round(24 * cam.zoom)}px`,
        backgroundPosition: `${cam.panX}px ${cam.panY}px`,
      }}
    >
      {/* Spatial cards layer */}
      <div
        style={{
          transform: `translate3d(${cam.panX}px, ${cam.panY}px, 0) scale(${cam.zoom})`,
          transformOrigin: '0 0',
        }}
        className="pointer-events-none absolute top-0 left-0 will-change-transform"
      >
        {sortedPlacements.map((p) => {
          const item = p.itemId ? itemsById.get(p.itemId) : undefined;
          const isSelected = activePlacementId === p.id || (item && selectedItemId === item.id);
          return (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                left: `${p.x}px`,
                top: `${p.y}px`,
                width: `${p.width}px`,
                height: `${p.height}px`,
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setActivePlacementId(p.id);
                if (item) onSelectItem(item.id);
                const maxZ = board.placements.reduce((m, x) => Math.max(m, x.zIndex), 0);
                if (p.zIndex < maxZ) {
                  onUpdateBoard(
                    board.id,
                    (b) => ({
                      ...b,
                      placements: b.placements.map((x) =>
                        x.id === p.id ? { ...x, zIndex: maxZ + 1 } : x
                      ),
                    }),
                    false
                  );
                }
                dragRef.current = {
                  mode: 'card',
                  placementId: p.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: p.x,
                  origY: p.y,
                  origW: p.width,
                  origH: p.height,
                };
              }}
              className="pointer-events-auto group cursor-move"
            >
              {item ? (
                <CanvaCard
                  item={item}
                  selected={Boolean(isSelected)}
                  onSelect={(id) => onSelectItem(id)}
                  onOpenLightbox={onOpenLightbox}
                  onToggleFavorite={onToggleFavorite}
                  onContextMenuItem={onContextMenuItem}
                />
              ) : (
                <div
                  className={cn(
                    'flex h-full w-full flex-col rounded-lg border border-border bg-card p-3 shadow-sm',
                    isSelected && 'ring-2 ring-foreground'
                  )}
                >
                  <input
                    type="text"
                    value={p.stickyTitle ?? ''}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateBoard(board.id, (b) => ({
                        ...b,
                        placements: b.placements.map((x) =>
                          x.id === p.id ? { ...x, stickyTitle: e.target.value } : x
                        ),
                      }))
                    }
                    className="bg-transparent text-[12px] font-semibold text-foreground focus:outline-none"
                  />
                  <textarea
                    value={p.stickyBody ?? ''}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateBoard(board.id, (b) => ({
                        ...b,
                        placements: b.placements.map((x) =>
                          x.id === p.id ? { ...x, stickyBody: e.target.value } : x
                        ),
                      }))
                    }
                    className="mt-1 flex-1 resize-none bg-transparent text-[11px] leading-relaxed text-muted-foreground focus:outline-none"
                  />
                </div>
              )}

              {/* Remove from board button */}
              <button
                type="button"
                title="Remove from board"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  removePlacement(p.id);
                }}
                className="absolute -top-2 -right-2 hidden h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow hover:text-foreground group-hover:flex cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>

              {/* Resize handle */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragRef.current = {
                    mode: 'resize',
                    placementId: p.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: p.x,
                    origY: p.y,
                    origW: p.width,
                    origH: p.height,
                  };
                }}
                className="absolute right-0.5 bottom-0.5 hidden h-3.5 w-3.5 cursor-nwse-resize rounded-br-md border-r-2 border-b-2 border-foreground/40 group-hover:block"
              />
            </div>
          );
        })}
      </div>

      {/* Bottom floating board toolbar */}
      <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border/70 bg-card/90 p-1.5 text-[12px] shadow-md backdrop-blur-md">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-background font-medium hover:opacity-90 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add from Library</span>
        </button>
        <button
          type="button"
          onClick={addStickyNote}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-foreground hover:bg-foreground/8 cursor-pointer"
        >
          <StickyNote className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Sticky Note</span>
        </button>
        <div className="mx-1 h-4 w-px bg-border" />
        <button
          type="button"
          onClick={fitBoard}
          title="Recenter board"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Library item picker popover */}
      {pickerOpen ? (
        <div className="absolute bottom-16 left-1/2 z-20 flex max-h-72 w-[460px] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border/60 px-3 py-2 text-[12px] font-medium">
            <span>Click a reference to place on {board.name}</span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2 overflow-y-auto p-3">
            {allItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onAddItemToBoard(board.id, item.id)}
                className="group relative h-20 overflow-hidden rounded-md border border-border/60 text-left hover:ring-2 hover:ring-foreground cursor-pointer"
                style={{ backgroundColor: item.dominantColor }}
              >
                {item.previewDataUrl ? (
                  <img
                    src={item.previewDataUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : null}
                <div className="absolute inset-x-0 bottom-0 truncate bg-zinc-950/75 px-1.5 py-0.5 text-[10px] text-zinc-100">
                  {item.title}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
