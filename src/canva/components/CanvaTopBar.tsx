/**
 * CanvaTopBar — borderless Reflo-style header aligned seamlessly with bg-background.
 *
 * Left: Back/Forward + collection title (and traffic lights when sidebar is collapsed).
 * Right: Item counter, Sort menu, 4 View Mode buttons (Justified / Masonry / Grid / Explore),
 * smooth Density/Zoom slider, Import, Quick Add (+), Filter toggle, Inspector toggle.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Compass,
  FileText,
  Filter,
  FolderInput,
  Grid2x2,
  ImagePlus,
  Link2,
  Palette,
  PanelLeftOpen,
  PanelRight,
  Plus,
  Rows3,
  Type,
  Upload,
} from 'lucide-react';
import { cn } from '@grove/ui';
import type { CanvaSortKey, CanvaViewMode } from '../model/types';
import { WindowTrafficLights } from './CanvaSidebar';

export type QuickCreateKind = 'url' | 'note' | 'typography' | 'color';

interface CanvaTopBarProps {
  title: string;
  itemCount: number;
  isBoardMode: boolean;
  sidebarOpen: boolean;
  onExpandSidebar: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  viewMode: CanvaViewMode;
  onViewModeChange: (mode: CanvaViewMode) => void;
  sortBy: CanvaSortKey;
  onSortChange: (sort: CanvaSortKey) => void;
  density: number;
  onDensityChange: (density: number) => void;
  filterOpen: boolean;
  hasActiveFilters: boolean;
  onToggleFilter: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  importingStatus: string | null;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onOpenCreateModal: (kind: QuickCreateKind) => void;
}

const VIEW_MODES: {
  id: CanvaViewMode;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'justified', label: 'Justified Rows', shortcut: '1', icon: Rows3 },
  { id: 'masonry', label: 'Masonry Waterfall', shortcut: '2', icon: Columns3 },
  { id: 'grid', label: 'Uniform Grid', shortcut: '3', icon: Grid2x2 },
  { id: 'explore', label: 'Explore Infinite Canvas', shortcut: '4', icon: Compass },
];

const SORT_OPTIONS: { id: CanvaSortKey; label: string }[] = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'size', label: 'Largest first' },
  { id: 'hue', label: 'Color spectrum' },
];

export function CanvaTopBar({
  title,
  itemCount,
  isBoardMode,
  sidebarOpen,
  onExpandSidebar,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortChange,
  density,
  onDensityChange,
  filterOpen,
  hasActiveFilters,
  onToggleFilter,
  inspectorOpen,
  onToggleInspector,
  importingStatus,
  onImportFiles,
  onImportFolder,
  onOpenCreateModal,
}: CanvaTopBarProps) {
  const [sortOpen, setSortOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
      if (addRef.current && !addRef.current.contains(e.target as Node)) setAddOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header
      data-tauri-drag-region
      className="relative z-20 flex h-11 flex-shrink-0 items-center justify-between bg-transparent px-3 select-none"
    >
      {/* Left segment: Collapsed traffic lights + Back/Forward + Title */}
      <div className="flex min-w-0 items-center gap-2">
        {!sidebarOpen ? (
          <div className="flex items-center gap-2.5 pr-1">
            <WindowTrafficLights />
            <button
              type="button"
              onClick={onExpandSidebar}
              title="Show sidebar"
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="flex items-center gap-0.5" data-no-drag="true">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={onGoBack}
            title="Back"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={onGoForward}
            title="Forward"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <h1 className="truncate text-[13px] font-semibold tracking-tight text-foreground">
          {title}
        </h1>

        {importingStatus ? (
          <span className="ml-2 rounded-full bg-foreground/8 px-2 py-0.5 text-[11px] text-muted-foreground animate-pulse">
            {importingStatus}
          </span>
        ) : null}
      </div>

      {/* Right segment: Count + Sort + View Modes + Zoom Slider + Actions */}
      <div className="flex items-center gap-1.5" data-no-drag="true">
        <span className="mr-1 hidden text-[11px] tabular-nums text-muted-foreground sm:inline">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>

        {!isBoardMode ? (
          <>
            {/* Sort dropdown */}
            <div ref={sortRef} className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                title="Sort items"
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer',
                  sortOpen && 'bg-foreground/10 text-foreground'
                )}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
              {sortOpen ? (
                <div className="absolute right-0 top-8 z-40 w-40 rounded-lg border border-border bg-card p-1 shadow-lg">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSortChange(opt.id);
                        setSortOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer',
                        sortBy === opt.id
                          ? 'bg-foreground/10 text-foreground font-medium'
                          : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                      )}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 4 View Mode Switcher (Justified / Masonry / Grid / Explore Compass) */}
            <div className="flex items-center gap-0.5 rounded-lg bg-foreground/[0.04] p-0.5">
              {VIEW_MODES.map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onViewModeChange(m.id)}
                    title={`${m.label} (${m.shortcut})`}
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-md transition-colors cursor-pointer',
                      active
                        ? 'bg-foreground text-background shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>

            {/* Density / Zoom Slider (Reflo signature control) */}
            <div className="mx-1 flex items-center gap-1.5">
              <input
                type="range"
                aria-label="Card size / zoom"
                min={0}
                max={100}
                value={density}
                onChange={(e) => onDensityChange(Number(e.target.value))}
                className="h-1 w-20 cursor-pointer appearance-none rounded-full bg-foreground/15 accent-foreground"
              />
            </div>
          </>
        ) : null}

        {/* Import files button */}
        <button
          type="button"
          onClick={onImportFiles}
          title="Import files"
          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" />
        </button>

        {/* Quick Add (+) menu */}
        <div ref={addRef} className="relative">
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            title="Add reference"
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer',
              addOpen && 'bg-foreground/10 text-foreground'
            )}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {addOpen ? (
            <div className="absolute right-0 top-8 z-40 w-48 rounded-lg border border-border bg-card p-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onImportFiles();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Import Files…</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onImportFolder();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <FolderInput className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Import Folder…</span>
              </button>
              <div className="my-1 h-px bg-border/60" />
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onOpenCreateModal('url');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Add URL / Web Clip</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onOpenCreateModal('note');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>New Reference Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onOpenCreateModal('typography');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <Type className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Typography Specimen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onOpenCreateModal('color');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/6 cursor-pointer"
              >
                <Palette className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Color Palette Card</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Filter toggle */}
        {!isBoardMode ? (
          <button
            type="button"
            onClick={onToggleFilter}
            title="Toggle filters"
            className={cn(
              'relative flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer',
              (filterOpen || hasActiveFilters) && 'bg-foreground/10 text-foreground'
            )}
          >
            <Filter className="h-3.5 w-3.5" />
            {hasActiveFilters ? (
              <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-foreground" />
            ) : null}
          </button>
        ) : null}

        {/* Inspector toggle */}
        <button
          type="button"
          onClick={onToggleInspector}
          title="Toggle inspector"
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer',
            inspectorOpen && 'bg-foreground/10 text-foreground'
          )}
        >
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
