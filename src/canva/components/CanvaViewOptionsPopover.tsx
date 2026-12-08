/**
 * CanvaViewOptionsPopover — Sooty-style View Options floating panel (Image 2):
 * Layout mode bar with active label, Size & Spacing -/+ steppers,
 * Subfolders (Hide / Tiles / Compact), Include Subfolders switch,
 * Sort by + Asc/Desc, and Item Info pills (Name, Subtitle mode, Rating, Tags, Colors, Badges).
 */

import React from 'react';
import {
  AlignLeft,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Badge,
  Columns3,
  Compass,
  FolderSync,
  Grid2x2,
  List,
  Minus,
  Palette,
  Plus,
  Rows3,
  Shuffle,
  Star,
  Tag,
  Type,
} from 'lucide-react';
import { cn } from '@grove/ui';
import type {
  CanvaItemInfoOptions,
  CanvaSortDir,
  CanvaSortKey,
  CanvaSubfolderDisplay,
  CanvaSubtitleMode,
  CanvaViewMode,
} from '../model/types';

interface CanvaViewOptionsPopoverProps {
  viewMode: CanvaViewMode;
  onViewModeChange: (mode: CanvaViewMode) => void;
  density: number;
  onDensityChange: (density: number) => void;
  gap: number;
  onGapChange: (gap: number) => void;
  subfolderDisplay: CanvaSubfolderDisplay;
  onSubfolderDisplayChange: (mode: CanvaSubfolderDisplay) => void;
  includeSubfolders: boolean;
  onToggleIncludeSubfolders: () => void;
  sortBy: CanvaSortKey;
  onSortChange: (sort: CanvaSortKey) => void;
  sortDir: CanvaSortDir;
  onToggleSortDir: () => void;
  itemInfo: CanvaItemInfoOptions;
  onChangeItemInfo: (patch: Partial<CanvaItemInfoOptions>) => void;
  scatterMode: boolean;
  onToggleScatter: () => void;
  watchedCount?: number;
  onOpenWatchedFolders?: () => void;
}

const LAYOUT_OPTIONS: {
  id: CanvaViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'grid', label: 'Grid', icon: Grid2x2 },
  { id: 'masonry', label: 'Masonry', icon: Columns3 },
  { id: 'justified', label: 'Justified', icon: Rows3 },
  { id: 'list', label: 'List', icon: List },
  { id: 'explore', label: 'Explore', icon: Compass },
];

const SORT_OPTIONS: { id: CanvaSortKey; label: string }[] = [
  { id: 'custom', label: 'Manual order' },
  { id: 'newest', label: 'Date added' },
  { id: 'title', label: 'Title' },
  { id: 'size', label: 'File size' },
  { id: 'rating', label: 'Rating' },
  { id: 'hue', label: 'Color hue' },
  { id: 'oldest', label: 'Oldest first' },
];

const SUBFOLDER_OPTIONS: { id: CanvaSubfolderDisplay; label: string }[] = [
  { id: 'hide', label: 'Hide' },
  { id: 'tiles', label: 'Tiles' },
  { id: 'compact', label: 'Compact' },
];

const SUBTITLE_MODES: { id: CanvaSubtitleMode; label: string }[] = [
  { id: 'dimensions', label: 'Dimensions' },
  { id: 'size', label: 'File size' },
  { id: 'format', label: 'Format' },
  { id: 'date', label: 'Date' },
];

export function CanvaViewOptionsPopover({
  viewMode,
  onViewModeChange,
  density,
  onDensityChange,
  gap,
  onGapChange,
  subfolderDisplay,
  onSubfolderDisplayChange,
  includeSubfolders,
  onToggleIncludeSubfolders,
  sortBy,
  onSortChange,
  sortDir,
  onToggleSortDir,
  itemInfo,
  onChangeItemInfo,
  scatterMode,
  onToggleScatter,
  watchedCount = 0,
  onOpenWatchedFolders,
}: CanvaViewOptionsPopoverProps) {
  const subtitleMode = itemInfo.subtitleMode ?? 'dimensions';

  const cycleSubtitleMode = () => {
    if (!itemInfo.showSubtitle) {
      onChangeItemInfo({ showSubtitle: true });
      return;
    }
    const idx = SUBTITLE_MODES.findIndex((m) => m.id === subtitleMode);
    const next = SUBTITLE_MODES[(idx + 1) % SUBTITLE_MODES.length];
    onChangeItemInfo({ subtitleMode: next.id });
  };

  return (
    <div className="absolute right-0 top-9 z-50 w-[304px] rounded-2xl border border-border/80 bg-card/95 p-3.5 text-[12px] text-foreground shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 select-none">
      {/* Layout mode switcher with active label (Image 2) */}
      <div className="mb-3.5 flex items-center gap-0.5 rounded-xl bg-foreground/[0.06] p-1">
        {LAYOUT_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = viewMode === opt.id && !scatterMode;
          return (
            <button
              key={opt.id}
              type="button"
              title={opt.label}
              onClick={() => onViewModeChange(opt.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] transition-all cursor-pointer',
                active
                  ? 'flex-[1.8] bg-foreground/15 px-2.5 text-foreground font-medium shadow-2xs'
                  : 'flex-1 text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5 flex-shrink-0" />
              {active ? <span>{opt.label}</span> : null}
            </button>
          );
        })}
      </div>

      {/* Size row with - [bar] + */}
      <div className="mb-2.5 flex items-center justify-between gap-2.5">
        <span className="w-20 text-[12px] text-foreground/85">Size</span>
        <div className="flex flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onDensityChange(Math.max(0, density - 10))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={density}
            onChange={(e) => onDensityChange(Number(e.target.value))}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/12 accent-foreground"
          />
          <button
            type="button"
            onClick={() => onDensityChange(Math.min(100, density + 10))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Spacing row with - [bar] + */}
      <div className="mb-3 flex items-center justify-between gap-2.5">
        <span className="w-20 text-[12px] text-foreground/85">Spacing</span>
        <div className="flex flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onGapChange(Math.max(2, gap - 2))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="range"
            min={2}
            max={28}
            value={gap}
            onChange={(e) => onGapChange(Number(e.target.value))}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/12 accent-foreground"
          />
          <button
            type="button"
            onClick={() => onGapChange(Math.min(28, gap + 2))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Subfolders segmented control (Hide | Tiles | Compact) */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[12px] text-foreground/85">Subfolders</span>
        <div className="flex items-center gap-0.5 rounded-lg bg-foreground/[0.06] p-0.5">
          {SUBFOLDER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSubfolderDisplayChange(opt.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] transition-colors cursor-pointer',
                subfolderDisplay === opt.id
                  ? 'bg-foreground/15 text-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Include subfolders toggle */}
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[12px] text-foreground/85">Include subfolders</span>
        <button
          type="button"
          role="switch"
          aria-checked={includeSubfolders}
          onClick={onToggleIncludeSubfolders}
          className={cn(
            'relative h-4.5 w-8 rounded-full transition-colors cursor-pointer',
            includeSubfolders ? 'bg-foreground' : 'bg-foreground/15'
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-background transition-transform',
              includeSubfolders && 'translate-x-3.5'
            )}
          />
        </button>
      </div>

      {/* Scatter pile toggle */}
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12px] text-foreground/85">
          <Shuffle className="h-3.5 w-3.5 opacity-70" />
          <span>Scatter pile</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={scatterMode}
          onClick={onToggleScatter}
          className={cn(
            'relative h-4.5 w-8 rounded-full transition-colors cursor-pointer',
            scatterMode ? 'bg-foreground' : 'bg-foreground/15'
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-background transition-transform',
              scatterMode && 'translate-x-3.5'
            )}
          />
        </button>
      </div>

      <div className="my-2.5 h-px bg-border/60" />

      {/* Sort By + Asc/Desc */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[12px] text-foreground/85">Sort by</span>
        <div className="flex items-center gap-1">
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as CanvaSortKey)}
            className="h-7 rounded-lg bg-foreground/[0.07] px-2.5 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30 cursor-pointer"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onToggleSortDir}
            title={sortDir === 'asc' ? 'Ascending' : 'Descending'}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground/[0.07] text-foreground hover:bg-foreground/14 transition-colors cursor-pointer"
          >
            {sortDir === 'asc' ? (
              <ArrowUpNarrowWide className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownWideNarrow className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="my-2.5 h-px bg-border/60" />

      {/* Item Info 6 pill buttons (Image 2) */}
      <div>
        <div className="mb-2 text-[11px] font-medium text-foreground/85">Item info</div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeItemInfo({ showTitle: !itemInfo.showTitle })}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showTitle
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <Type className="h-3 w-3" />
            <span>Name</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeItemInfo({ showSubtitle: !itemInfo.showSubtitle })}
            onContextMenu={(e) => {
              e.preventDefault();
              cycleSubtitleMode();
            }}
            title={`Toggle subtitle (Right-click to switch: ${subtitleMode})`}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showSubtitle
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <AlignLeft className="h-3 w-3" />
            <span>Subtitle</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeItemInfo({ showRating: !itemInfo.showRating })}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showRating
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <Star className="h-3 w-3" />
            <span>Rating</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeItemInfo({ showTags: !itemInfo.showTags })}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showTags
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <Tag className="h-3 w-3" />
            <span>Tags</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeItemInfo({ showColors: !itemInfo.showColors })}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showColors
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <Palette className="h-3 w-3" />
            <span>Colors</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeItemInfo({ showBadges: !itemInfo.showBadges })}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] transition-colors cursor-pointer',
              itemInfo.showBadges
                ? 'bg-foreground text-background font-medium'
                : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground'
            )}
          >
            <Badge className="h-3 w-3" />
            <span>Badges</span>
          </button>
        </div>
      </div>

      {onOpenWatchedFolders ? (
        <>
          <div className="my-2.5 h-px bg-border/60" />
          <button
            type="button"
            onClick={onOpenWatchedFolders}
            className="flex w-full items-center justify-between rounded-lg bg-foreground/[0.05] px-2.5 py-2 text-[11.5px] text-foreground hover:bg-foreground/10 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <FolderSync className="h-3.5 w-3.5 opacity-75" />
              <span>Watched Folders…</span>
            </span>
            <span className="rounded-full bg-foreground/[0.08] px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {watchedCount}
            </span>
          </button>
        </>
      ) : null}
    </div>
  );
}
