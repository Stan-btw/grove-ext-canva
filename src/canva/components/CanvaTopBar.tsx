/**
 * CanvaTopBar — borderless Reflo-style header aligned seamlessly with bg-background.
 *
 * Left: Back/Forward + collection title (and traffic lights when sidebar is collapsed).
 * Right: Item counter, Sort menu, 4 View Mode buttons (Justified / Masonry / Grid / Explore),
 * smooth Density/Zoom slider, Import, Quick Add (+), Filter toggle, Inspector toggle.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  Compass,
  FileImage,
  FileText,
  Folder,
  FolderInput,
  Grid2x2,
  HardDrive,
  HelpCircle,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Palette,
  PanelLeftOpen,
  PanelRight,
  Plus,
  RectangleHorizontal,
  Rows3,
  Search,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '@grove/ui';
import type {
  CanvaFilterState,
  CanvaFolder,
  CanvaItemInfoOptions,
  CanvaShapeFilter,
  CanvaSizeFilter,
  CanvaSortDir,
  CanvaSortKey,
  CanvaSubfolderDisplay,
  CanvaViewMode,
} from '../model/types';
import { CanvaColorMatrixPopover } from './CanvaColorMatrixPopover';
import { WindowTrafficLights } from './CanvaSidebar';
import { CanvaViewOptionsPopover } from './CanvaViewOptionsPopover';

export type QuickCreateKind = 'url' | 'note' | 'typography' | 'color';

type TopBarMenu =
  | 'color'
  | 'tags'
  | 'folder'
  | 'shape'
  | 'rating'
  | 'format'
  | 'size'
  | 'add'
  | 'viewOpts'
  | null;

const SHAPE_OPTIONS: { id: CanvaShapeFilter; label: string }[] = [
  { id: 'all', label: 'Any shape' },
  { id: 'landscape', label: 'Landscape' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'square', label: 'Square' },
];

const SIZE_OPTIONS: { id: CanvaSizeFilter; label: string }[] = [
  { id: 'all', label: 'Any size' },
  { id: 'small', label: 'Small (< 500 KB)' },
  { id: 'medium', label: 'Medium (0.5–2 MB)' },
  { id: 'large', label: 'Large (> 2 MB)' },
];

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
  sortDir: CanvaSortDir;
  onToggleSortDir: () => void;
  density: number;
  onDensityChange: (density: number) => void;
  gap: number;
  onGapChange: (gap: number) => void;
  subfolderDisplay: CanvaSubfolderDisplay;
  onSubfolderDisplayChange: (mode: CanvaSubfolderDisplay) => void;
  includeSubfolders: boolean;
  onToggleIncludeSubfolders: () => void;
  itemInfo: CanvaItemInfoOptions;
  onChangeItemInfo: (patch: Partial<CanvaItemInfoOptions>) => void;
  scatterMode: boolean;
  onToggleScatter: () => void;
  watchedCount?: number;
  onOpenWatchedFolders?: () => void;
  filter: CanvaFilterState;
  onFilterChange: (next: CanvaFilterState) => void;
  allTags: { tag: string; count: number }[];
  allFormats: { format: string; count: number }[];
  folders: CanvaFolder[];
  activeFolderId: string | null;
  onSelectFolder: (folderId: string | null) => void;
  onScanScope: () => void;
  aiScanning: boolean;
  activeScanLabel: string;
  scanScopeLabel: string;
  scanScopeCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onOpenQuickSearch: () => void;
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
  { id: 'list', label: 'List Table', shortcut: '4', icon: List },
  { id: 'explore', label: 'Explore Infinite Canvas', shortcut: '5', icon: Compass },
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
  sortDir,
  onToggleSortDir,
  density,
  onDensityChange,
  gap,
  onGapChange,
  subfolderDisplay,
  onSubfolderDisplayChange,
  includeSubfolders,
  onToggleIncludeSubfolders,
  itemInfo,
  onChangeItemInfo,
  scatterMode,
  onToggleScatter,
  watchedCount,
  onOpenWatchedFolders,
  filter,
  onFilterChange,
  allTags,
  allFormats,
  folders,
  activeFolderId,
  onSelectFolder,
  onScanScope,
  aiScanning,
  activeScanLabel,
  scanScopeLabel,
  scanScopeCount,
  searchQuery,
  onSearchChange,
  searchInputRef,
  onOpenQuickSearch,
  inspectorOpen,
  onToggleInspector,
  importingStatus,
  onImportFiles,
  onImportFolder,
  onOpenCreateModal,
}: CanvaTopBarProps) {
  const [openMenu, setOpenMenu] = useState<TopBarMenu>(null);
  const rightPillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rightPillRef.current && !rightPillRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleMenu = (menu: Exclude<TopBarMenu, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  return (
    <header
      data-tauri-drag-region
      className="relative z-20 flex h-12 flex-shrink-0 items-center justify-between gap-2 bg-transparent px-3 select-none"
    >
      {/* Left segment: Settings gear + Back/Fwd + Floating Pill (Title + Count | Search + ? + ✨) */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {!sidebarOpen ? (
          <div className="flex items-center gap-2 pr-0.5">
            <WindowTrafficLights />
            <button
              type="button"
              onClick={onExpandSidebar}
              title="Show sidebar"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Settings / Watched Folders circular button */}
        {onOpenWatchedFolders ? (
          <button
            type="button"
            onClick={onOpenWatchedFolders}
            title="Watched Folders & Settings"
            data-no-drag="true"
            className="relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-border/60 bg-foreground/[0.05] text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            {watchedCount && watchedCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-foreground" />
            ) : null}
          </button>
        ) : null}

        {/* Left Floating Glass Pill: Title + Count | Search + ? + ✨ */}
        <div
          data-no-drag="true"
          className="flex h-8 min-w-0 max-w-[440px] flex-1 items-center gap-2 rounded-full border border-border/60 bg-foreground/[0.05] px-3 backdrop-blur-md"
        >
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canGoBack}
              onClick={onGoBack}
              title="Back"
              className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!canGoForward}
              onClick={onGoForward}
              title="Forward"
              className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <h1 className="truncate text-[12.5px] font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <span className="flex-shrink-0 text-[11.5px] tabular-nums text-muted-foreground">
            {itemCount.toLocaleString()}
          </span>

          <div className="mx-0.5 h-3.5 w-px flex-shrink-0 bg-border/70" />

          {/* Inline Search Input (⌘F) */}
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/75" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searchQuery) {
                  e.preventDefault();
                  onSearchChange('');
                }
              }}
              placeholder="Search"
              aria-label="Search references"
              className="h-7 w-full min-w-[60px] bg-transparent pl-2 pr-5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                title="Clear search"
                className="absolute right-0 flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onOpenQuickSearch}
            title="Command Palette & Shortcuts (⌘K)"
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={scanScopeCount === 0}
            onClick={onScanScope}
            title={
              aiScanning
                ? `Scanning ${activeScanLabel}…`
                : `Scan ${scanScopeLabel} (${scanScopeCount}) with AI`
            }
            className={cn(
              'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default',
              aiScanning
                ? 'bg-foreground/15 text-foreground animate-pulse'
                : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
          </button>
        </div>

        {importingStatus ? (
          <span className="rounded-full bg-foreground/8 px-2.5 py-0.5 text-[11px] text-muted-foreground animate-pulse">
            {importingStatus}
          </span>
        ) : null}
      </div>

      {/* Right segment: Floating Glass Pill (Filter dropdowns + Add + View Options) + Inspector */}
      <div className="flex flex-shrink-0 items-center gap-1.5" data-no-drag="true">
        {!isBoardMode ? (
          <div
            ref={rightPillRef}
            className="flex h-8 items-center gap-0.5 rounded-full border border-border/60 bg-foreground/[0.05] px-1.5 backdrop-blur-md"
          >
            {/* Color dropdown */}
            <div className="relative">
              <button
                type="button"
                title="Filter by Color"
                onClick={() => toggleMenu('color')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.colorHex
                    ? 'bg-foreground text-background'
                    : openMenu === 'color'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                {filter.colorHex ? (
                  <span
                    className="h-3 w-3 rounded-full border border-white/40"
                    style={{ backgroundColor: filter.colorHex }}
                  />
                ) : (
                  <Palette className="h-3.5 w-3.5" />
                )}
              </button>
              {openMenu === 'color' ? (
                <div className="absolute right-0 top-9 z-50">
                  <CanvaColorMatrixPopover
                    value={filter.colorHex}
                    onChange={(colorHex) => onFilterChange({ ...filter, colorHex })}
                    onClose={() => setOpenMenu(null)}
                  />
                </div>
              ) : null}
            </div>

            {/* Tags dropdown */}
            <div className="relative">
              <button
                type="button"
                title="Filter by Tags"
                onClick={() => toggleMenu('tags')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.tag
                    ? 'bg-foreground text-background'
                    : openMenu === 'tags'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <Tag className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'tags' ? (
                <div className="absolute right-0 top-9 z-50 max-h-60 w-52 overflow-y-auto rounded-xl border border-border bg-card/95 p-1.5 shadow-xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterChange({ ...filter, tag: null });
                      setOpenMenu(null);
                    }}
                    className={cn(
                      'flex w-full items-center rounded-md px-2 py-1 text-left text-[11px] cursor-pointer',
                      !filter.tag
                        ? 'bg-foreground text-background font-medium'
                        : 'text-foreground hover:bg-foreground/8'
                    )}
                  >
                    All tags
                  </button>
                  {allTags.length === 0 ? (
                    <div className="px-2 py-2 text-center text-[11px] text-muted-foreground">
                      No tags yet
                    </div>
                  ) : (
                    allTags.map(({ tag, count }) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          onFilterChange({ ...filter, tag: filter.tag === tag ? null : tag });
                          setOpenMenu(null);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] cursor-pointer',
                          filter.tag === tag
                            ? 'bg-foreground text-background font-medium'
                            : 'text-foreground hover:bg-foreground/8'
                        )}
                      >
                        <span className="truncate">#{tag}</span>
                        <span className="font-mono text-[10px] opacity-60">{count}</span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            {/* Folders dropdown */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                title="Filter by Folder"
                onClick={() => toggleMenu('folder')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  activeFolderId
                    ? 'bg-foreground text-background'
                    : openMenu === 'folder'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <Folder className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'folder' ? (
                <div className="absolute right-0 top-9 z-50 max-h-60 w-48 overflow-y-auto rounded-xl border border-border bg-card/95 p-1.5 shadow-xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFolder(null);
                      setOpenMenu(null);
                    }}
                    className={cn(
                      'flex w-full items-center rounded-md px-2 py-1 text-left text-[11px] cursor-pointer',
                      !activeFolderId
                        ? 'bg-foreground text-background font-medium'
                        : 'text-foreground hover:bg-foreground/8'
                    )}
                  >
                    All folders
                  </button>
                  {folders.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        onSelectFolder(folder.id);
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] cursor-pointer',
                        activeFolderId === folder.id
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground hover:bg-foreground/8'
                      )}
                    >
                      <Folder className="h-3 w-3 flex-shrink-0 opacity-70" />
                      <span className="truncate">{folder.name}</span>
                    </button>
                  ))}
                  <div className="my-1 h-px bg-border/60" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onImportFolder();
                    }}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <FolderInput className="h-3 w-3 text-muted-foreground" />
                    <span>Import Folder…</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Shape dropdown */}
            <div className="relative hidden md:block">
              <button
                type="button"
                title="Filter by Shape"
                onClick={() => toggleMenu('shape')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.shape !== 'all'
                    ? 'bg-foreground text-background'
                    : openMenu === 'shape'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <RectangleHorizontal className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'shape' ? (
                <div className="absolute right-0 top-9 z-50 w-36 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
                  {SHAPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onFilterChange({ ...filter, shape: opt.id });
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[11px] cursor-pointer',
                        filter.shape === opt.id
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground hover:bg-foreground/8'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Rating dropdown */}
            <div className="relative hidden md:block">
              <button
                type="button"
                title="Filter by Rating"
                onClick={() => toggleMenu('rating')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.minRating > 0
                    ? 'bg-foreground text-background'
                    : openMenu === 'rating'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <Star className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'rating' ? (
                <div className="absolute right-0 top-9 z-50 w-36 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
                  {[0, 1, 2, 3, 4, 5].map((stars) => (
                    <button
                      key={stars}
                      type="button"
                      onClick={() => {
                        onFilterChange({ ...filter, minRating: stars });
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                        filter.minRating === stars
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground hover:bg-foreground/8'
                      )}
                    >
                      <span>{stars === 0 ? 'Any rating' : `${stars}+ stars`}</span>
                      {stars > 0 ? (
                        <span className="text-[10px] opacity-80">{'★'.repeat(stars)}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Format dropdown */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                title="Filter by Format"
                onClick={() => toggleMenu('format')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.format
                    ? 'bg-foreground text-background'
                    : openMenu === 'format'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <FileImage className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'format' ? (
                <div className="absolute right-0 top-9 z-50 max-h-52 w-40 overflow-y-auto rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterChange({ ...filter, format: null });
                      setOpenMenu(null);
                    }}
                    className={cn(
                      'flex w-full items-center rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                      !filter.format
                        ? 'bg-foreground text-background font-medium'
                        : 'text-foreground hover:bg-foreground/8'
                    )}
                  >
                    All formats
                  </button>
                  {allFormats.map(({ format, count }) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => {
                        onFilterChange({ ...filter, format: filter.format === format ? null : format });
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                        filter.format === format
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground hover:bg-foreground/8'
                      )}
                    >
                      <span className="font-mono">{format}</span>
                      <span className="font-mono text-[10px] opacity-60">{count}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* File Size dropdown */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                title="Filter by File Size"
                onClick={() => toggleMenu('size')}
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer',
                  filter.sizeRange !== 'all'
                    ? 'bg-foreground text-background'
                    : openMenu === 'size'
                      ? 'bg-foreground/15 text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                )}
              >
                <HardDrive className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'size' ? (
                <div className="absolute right-0 top-9 z-50 w-44 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onFilterChange({ ...filter, sizeRange: opt.id });
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[11px] cursor-pointer',
                        filter.sizeRange === opt.id
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground hover:bg-foreground/8'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mx-0.5 h-3.5 w-px bg-border/70" />

            {/* Quick Add (+) menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('add')}
                title="Add or Import reference"
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer',
                  openMenu === 'add' && 'bg-foreground/15 text-foreground'
                )}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'add' ? (
                <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onImportFiles();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Import Files…</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onImportFolder();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <FolderInput className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Import Folder…</span>
                  </button>
                  <div className="my-1 h-px bg-border/60" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCreateModal('url');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Add URL / Web Clip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCreateModal('note');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>New Reference Note</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCreateModal('typography');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <Type className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Typography Specimen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCreateModal('color');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-foreground hover:bg-foreground/8 cursor-pointer"
                  >
                    <Palette className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Color Palette Card</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* View Options Popover trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('viewOpts')}
                title="View options (layout, size, spacing, sort, item info, watched folders)"
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer',
                  openMenu === 'viewOpts' && 'bg-foreground/15 text-foreground'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'viewOpts' ? (
                <CanvaViewOptionsPopover
                  viewMode={viewMode}
                  onViewModeChange={onViewModeChange}
                  density={density}
                  onDensityChange={onDensityChange}
                  gap={gap}
                  onGapChange={onGapChange}
                  subfolderDisplay={subfolderDisplay}
                  onSubfolderDisplayChange={onSubfolderDisplayChange}
                  includeSubfolders={includeSubfolders}
                  onToggleIncludeSubfolders={onToggleIncludeSubfolders}
                  sortBy={sortBy}
                  onSortChange={onSortChange}
                  sortDir={sortDir}
                  onToggleSortDir={onToggleSortDir}
                  itemInfo={itemInfo}
                  onChangeItemInfo={onChangeItemInfo}
                  scatterMode={scatterMode}
                  onToggleScatter={onToggleScatter}
                  watchedCount={watchedCount}
                  onOpenWatchedFolders={() => {
                    setOpenMenu(null);
                    onOpenWatchedFolders?.();
                  }}
                />
              ) : null}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onImportFiles}
            title="Import files"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-foreground/[0.05] text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Inspector toggle */}
        <button
          type="button"
          onClick={onToggleInspector}
          title="Toggle inspector"
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-foreground/[0.05] text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors cursor-pointer',
            inspectorOpen && 'bg-foreground/15 text-foreground'
          )}
        >
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
