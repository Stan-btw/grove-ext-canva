/**
 * CanvaSidebar — Reflo-inspired left navigation rail in Graphite & Zinc tokens.
 *
 * Includes macOS traffic lights, library header, Cmd+F search + color filter,
 * smart library sections with live counts, Boards, Smart Folders, recursive
 * Folder tree (with drag-to-organize drop targets), and bottom AI Analysis widget.
 */

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Folder,
  FolderOpen,
  FolderPlus,
  Image,
  Inbox,
  LayoutDashboard,
  Loader2,
  Palette,
  PanelLeftClose,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { cn } from '@grove/ui';
import type { CanvaAiQueueStatus } from '../hooks/useCanvaAiQueue';
import type { CanvaSidebarCounts } from '../model/filters';
import type {
  CanvaBoard,
  CanvaFolder,
  CanvaNavTarget,
  CanvaSmartFolder,
  CanvaSmartSection,
} from '../model/types';

interface CanvaSidebarProps {
  libraryName: string;
  nav: CanvaNavTarget;
  onNavigate: (target: CanvaNavTarget) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onOpenQuickSearch?: () => void;
  colorFilterActive: boolean;
  onToggleFilterBar: () => void;
  counts: CanvaSidebarCounts;
  folders: CanvaFolder[];
  smartFolders: CanvaSmartFolder[];
  boards: CanvaBoard[];
  aiStatus: CanvaAiQueueStatus;
  aiPaused: boolean;
  onToggleAiPaused: () => void;
  onCollapse: () => void;
  onOpenNewFolder: (parentId?: string | null) => void;
  onOpenNewSmartFolder: () => void;
  onOpenNewBoard: () => void;
  onDeleteFolder: (id: string) => void;
  onDeleteSmartFolder: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onDropItemOnFolder: (itemId: string, folderId: string) => void;
}

export function WindowTrafficLights() {
  const close = () => {
    if (window.grove?.window?.close) window.grove.window.close();
    else {
      try {
        void getCurrentWindow().close();
      } catch {
        window.close();
      }
    }
  };
  const minimize = () => {
    if (window.grove?.window?.minimize) window.grove.window.minimize();
    else {
      try {
        void getCurrentWindow().minimize();
      } catch {}
    }
  };
  const toggleMax = () => {
    try {
      void getCurrentWindow().toggleMaximize();
    } catch {}
  };
  return (
    <div className="flex items-center gap-1.5" data-no-drag="true">
      <button
        type="button"
        aria-label="Close window"
        onClick={close}
        className="h-3 w-3 rounded-full bg-[#ff5f57] border border-[#e0443e]/30 hover:opacity-80 transition-opacity cursor-pointer"
      />
      <button
        type="button"
        aria-label="Minimize window"
        onClick={minimize}
        className="h-3 w-3 rounded-full bg-[#febc2e] border border-[#d89e24]/30 hover:opacity-80 transition-opacity cursor-pointer"
      />
      <button
        type="button"
        aria-label="Maximize window"
        onClick={toggleMax}
        className="h-3 w-3 rounded-full bg-[#28c840] border border-[#1aab29]/30 hover:opacity-80 transition-opacity cursor-pointer"
      />
    </div>
  );
}

const SMART_SECTIONS: {
  id: CanvaSmartSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: keyof Pick<
    CanvaSidebarCounts,
    'all' | 'uncategorized' | 'untagged' | 'aiPending' | 'duplicates' | 'favorites'
  >;
}[] = [
  { id: 'all', label: 'All', icon: Image, countKey: 'all' },
  { id: 'uncategorized', label: 'Uncategorized', icon: Inbox, countKey: 'uncategorized' },
  { id: 'untagged', label: 'Untagged', icon: Tag, countKey: 'untagged' },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'random', label: 'Random', icon: Shuffle },
  { id: 'ai-pending', label: 'AI Pending', icon: Sparkles, countKey: 'aiPending' },
  { id: 'duplicates', label: 'Duplicates', icon: Copy, countKey: 'duplicates' },
  { id: 'favorites', label: 'Starred', icon: Star, countKey: 'favorites' },
];

export function CanvaSidebar({
  libraryName,
  nav,
  onNavigate,
  searchQuery,
  onSearchChange,
  searchInputRef,
  onOpenQuickSearch,
  colorFilterActive,
  onToggleFilterBar,
  counts,
  folders,
  smartFolders,
  boards,
  aiStatus,
  aiPaused,
  onToggleAiPaused,
  onCollapse,
  onOpenNewFolder,
  onOpenNewSmartFolder,
  onOpenNewBoard,
  onDeleteFolder,
  onDeleteSmartFolder,
  onDeleteBoard,
  onDropItemOnFolder,
}: CanvaSidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['folder_posters']));
  const [dragFolderId, setDragFolderId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const hasMatchingFolderSubtree = (folderId: string): boolean => {
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return false;
    if (folder.name.toLowerCase().includes(normalizedQuery)) return true;
    return folders.some((f) => f.parentId === folderId && hasMatchingFolderSubtree(f.id));
  };

  const filteredBoards = normalizedQuery
    ? boards.filter((b) => b.name.toLowerCase().includes(normalizedQuery))
    : boards;

  const filteredSmartFolders = normalizedQuery
    ? smartFolders.filter((sf) => sf.name.toLowerCase().includes(normalizedQuery))
    : smartFolders;

  const renderFolderTree = (parentId: string | null, depth = 0) => {
    const children = folders.filter(
      (f) => f.parentId === parentId && (!normalizedQuery || hasMatchingFolderSubtree(f.id))
    );
    return children.map((folder) => {
      const subFolders = folders.filter(
        (f) => f.parentId === folder.id && (!normalizedQuery || hasMatchingFolderSubtree(f.id))
      );
      const hasChildren = subFolders.length > 0;
      const isExpanded = expandedFolders.has(folder.id) || Boolean(normalizedQuery && hasChildren);
      const isActive = nav.type === 'folder' && nav.folderId === folder.id;
      const isDropTarget = dragFolderId === folder.id;
      const count = counts.byFolder[folder.id] ?? 0;

      return (
        <div key={folder.id}>
          <div
            onClick={() => onNavigate({ type: 'folder', folderId: folder.id })}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('application/x-canva-item-id')) {
                e.preventDefault();
                setDragFolderId(folder.id);
              }
            }}
            onDragLeave={() => {
              if (dragFolderId === folder.id) setDragFolderId(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragFolderId(null);
              const itemId = e.dataTransfer.getData('application/x-canva-item-id');
              if (itemId) onDropItemOnFolder(itemId, folder.id);
            }}
            data-active={isActive ? 'true' : undefined}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={cn(
              'grove-nav-btn group flex h-7 items-center justify-between rounded-[7px] pr-2 text-[12px] cursor-pointer',
              isActive
                ? 'text-foreground font-medium'
                : 'text-foreground/70 hover:text-foreground',
              isDropTarget && 'ring-1 ring-foreground/50 bg-foreground/10'
            )}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(folder.id);
                  }}
                  className="flex h-4 w-4 items-center justify-center rounded hover:bg-foreground/10"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 opacity-60" />
                  ) : (
                    <ChevronRight className="h-3 w-3 opacity-60" />
                  )}
                </button>
              ) : (
                <span className="w-4" />
              )}
              {isActive || isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 flex-shrink-0 opacity-75" />
              ) : (
                <Folder className="h-3.5 w-3.5 flex-shrink-0 opacity-70" />
              )}
              <span className="truncate">{folder.name}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="New subfolder"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenNewFolder(folder.id);
                }}
                className="hidden h-4 w-4 items-center justify-center rounded hover:bg-foreground/10 group-hover:flex"
              >
                <FolderPlus className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                title="Delete folder"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFolder(folder.id);
                }}
                className="hidden h-4 w-4 items-center justify-center rounded hover:bg-foreground/10 group-hover:flex"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
              <span className="text-[11px] tabular-nums opacity-55">{count}</span>
            </div>
          </div>
          {hasChildren && isExpanded ? renderFolderTree(folder.id, depth + 1) : null}
        </div>
      );
    });
  };

  const progressPct =
    aiStatus.totalCount > 0
      ? Math.round((aiStatus.mamboCount / aiStatus.totalCount) * 100)
      : 100;

  return (
    <aside className="flex h-full w-[232px] flex-shrink-0 flex-col bg-transparent text-foreground select-none">
      {/* Top macOS traffic lights + sidebar collapse */}
      <div
        data-tauri-drag-region
        className="flex h-11 flex-shrink-0 items-center justify-between px-3.5"
      >
        <WindowTrafficLights />
        <button
          type="button"
          onClick={onCollapse}
          title="Collapse sidebar"
          className="grove-chrome-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] text-foreground/60 hover:text-foreground"
        >
          <PanelLeftClose className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Library identity */}
      <div className="px-2.5 pb-2.5">
        <div className="grove-glass-pill flex items-center gap-2 rounded-[10px] px-2.5 py-1.5">
          <div className="flex h-5 w-5 items-center justify-center rounded-[6px] bg-foreground text-background text-[10px] font-bold">
            C
          </div>
          <span className="truncate text-[12.5px] font-semibold tracking-tight text-foreground">
            {libraryName}
          </span>
        </div>

        {/* Search input (⌘F) + quick search (⌘K) + filter trigger */}
        <div className="relative mt-2 flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground/75" />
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
            placeholder="Rechercher…"
            aria-label="Rechercher dans Canva"
            className="grove-glass-input h-7.5 w-full rounded-[8px] pl-8 pr-16 text-[12px] text-foreground placeholder:text-foreground/45 outline-none"
          />
          <div className="absolute right-1.5 flex items-center gap-0.5">
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                title="Effacer la recherche"
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-foreground/55 hover:text-foreground transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            ) : onOpenQuickSearch ? (
              <button
                type="button"
                onClick={onOpenQuickSearch}
                title="Recherche flottante (⌘K)"
                className="cursor-pointer rounded border border-border/60 bg-foreground/[0.04] px-1 py-0.5 font-mono text-[9.5px] font-medium text-muted-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                ⌘K
              </button>
            ) : null}
            <button
              type="button"
              onClick={onToggleFilterBar}
              title="Color & tag filters"
              className={cn(
                'flex h-5 w-5 cursor-pointer items-center justify-center rounded text-foreground/55 hover:text-foreground transition-colors',
                colorFilterActive && 'text-foreground bg-foreground/10'
              )}
            >
              <Palette className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable navigation rail */}
      <div className="scrollbar-hide flex-1 overflow-y-auto px-2 pb-3 space-y-4">
        {/* Core smart sections */}
        <div className="space-y-0.5">
          {SMART_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = nav.type === 'section' && nav.section === sec.id;
            const badge = sec.countKey ? counts[sec.countKey] : undefined;
            return (
              <button
                key={sec.id}
                type="button"
                data-active={isActive ? 'true' : undefined}
                onClick={() => onNavigate({ type: 'section', section: sec.id })}
                className={cn(
                  'grove-nav-btn flex h-7.5 w-full items-center justify-between rounded-[7px] px-2 text-[12.5px] cursor-pointer',
                  isActive
                    ? 'text-foreground font-medium'
                    : 'text-foreground/70 hover:text-foreground'
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Icon className={cn('h-3.5 w-3.5 flex-shrink-0', isActive ? 'text-foreground' : 'opacity-65')} />
                  <span className="truncate">{sec.label}</span>
                </span>
                {badge !== undefined && badge > 0 ? (
                  <span className="rounded px-1.5 py-0.5 text-[10px] tabular-nums bg-foreground/[0.06] text-foreground/55">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Boards */}
        <div>
          <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-medium uppercase tracking-wider text-foreground/45">
            <span>Boards</span>
            <button
              type="button"
              onClick={onOpenNewBoard}
              title="New board"
              className="grove-chrome-btn flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded hover:text-foreground"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              data-active={nav.type === 'all-boards' ? 'true' : undefined}
              onClick={() => onNavigate({ type: 'all-boards' })}
              className={cn(
                'grove-nav-btn flex h-7.5 w-full items-center justify-between rounded-[7px] px-2 text-[12.5px] cursor-pointer',
                nav.type === 'all-boards'
                  ? 'text-foreground font-medium'
                  : 'text-foreground/70 hover:text-foreground'
              )}
            >
              <span className="flex items-center gap-2">
                <LayoutDashboard className="h-3.5 w-3.5 opacity-70" />
                <span>All Boards</span>
              </span>
              <span className="text-[11px] tabular-nums opacity-55">{boards.length}</span>
            </button>

            {filteredBoards.map((board) => {
              const isActive = nav.type === 'board' && nav.boardId === board.id;
              return (
                <div
                  key={board.id}
                  data-active={isActive ? 'true' : undefined}
                  onClick={() => onNavigate({ type: 'board', boardId: board.id })}
                  className={cn(
                    'grove-nav-btn group flex h-7 items-center justify-between rounded-[7px] px-2 text-[12px] cursor-pointer',
                    isActive
                      ? 'text-foreground font-medium'
                      : 'text-foreground/70 hover:text-foreground'
                  )}
                >
                  <span className="truncate pl-5">{board.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Delete board"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBoard(board.id);
                      }}
                      className="hidden h-4 w-4 items-center justify-center rounded hover:bg-foreground/10 group-hover:flex"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                    <span className="text-[11px] tabular-nums opacity-55">
                      {board.placements.length}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Smart Folders */}
        <div>
          <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-medium uppercase tracking-wider text-foreground/45">
            <span>Smart Folders</span>
            <button
              type="button"
              onClick={onOpenNewSmartFolder}
              title="New smart folder"
              className="grove-chrome-btn flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded hover:text-foreground"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <div className="space-y-0.5">
            {filteredSmartFolders.map((sf) => {
              const isActive = nav.type === 'smart-folder' && nav.smartFolderId === sf.id;
              return (
                <div
                  key={sf.id}
                  data-active={isActive ? 'true' : undefined}
                  onClick={() => onNavigate({ type: 'smart-folder', smartFolderId: sf.id })}
                  className={cn(
                    'grove-nav-btn group flex h-7 items-center justify-between rounded-[7px] px-2 text-[12px] cursor-pointer',
                    isActive
                      ? 'text-foreground font-medium'
                      : 'text-foreground/70 hover:text-foreground'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <SlidersHorizontal className="h-3 w-3 flex-shrink-0 opacity-70" />
                    <span className="truncate">{sf.name}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Delete smart folder"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSmartFolder(sf.id);
                      }}
                      className="hidden h-4 w-4 items-center justify-center rounded hover:bg-foreground/10 group-hover:flex"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                    <span className="text-[11px] tabular-nums opacity-55">
                      {counts.bySmartFolder[sf.id] ?? 0}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Folders */}
        <div>
          <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-medium uppercase tracking-wider text-foreground/45">
            <span>Folders</span>
            <button
              type="button"
              onClick={() => onOpenNewFolder(null)}
              title="New folder"
              className="grove-chrome-btn flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded hover:text-foreground"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <div className="space-y-0.5">{renderFolderTree(null, 0)}</div>
        </div>
      </div>

      {/* Bottom AI Analysis status widget (mirrors Reflo's bottom-left widget) */}
      <div className="flex-shrink-0 px-2.5 pb-2.5 pt-1">
        <div className="grove-glass-pill rounded-[10px] px-2.5 py-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'section', section: 'ai-pending' })}
              className="flex items-center gap-1.5 text-[11px] font-medium text-foreground hover:opacity-80 cursor-pointer"
            >
              {aiStatus.currentItemTitle ? (
                <Loader2 className="h-3 w-3 animate-spin opacity-80" />
              ) : (
                <Sparkles className="h-3 w-3 opacity-75" />
              )}
              <span>{aiStatus.agentName} · AI</span>
            </button>
            <div className="flex items-center gap-0.5">
              {aiStatus.mamboCount < aiStatus.totalCount ? (
                <button
                  type="button"
                  onClick={aiStatus.reanalyzeAllWithMambo}
                  title={`Run ${aiStatus.agentName} on all items`}
                  className="flex h-5 w-5 items-center justify-center rounded hover:bg-foreground/10 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={onToggleAiPaused}
                title={aiPaused ? 'Resume AI analysis' : 'Pause AI analysis'}
                className="flex h-5 w-5 items-center justify-center rounded hover:bg-foreground/10 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {aiPaused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
              </button>
            </div>
          </div>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full rounded-full bg-foreground/60 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="flex-shrink-0 tabular-nums">
              {aiStatus.mamboCount} / {aiStatus.totalCount}
            </span>
            <span className="truncate" title={aiStatus.lastError ?? aiStatus.currentItemTitle ?? undefined}>
              {aiStatus.currentItemTitle
                ? `Analyzing ${aiStatus.currentItemTitle}`
                : aiStatus.lastError
                  ? aiStatus.lastError
                  : aiPaused
                    ? 'Paused'
                    : aiStatus.pendingCount > 0
                      ? `${aiStatus.pendingCount} pending`
                      : 'Up to date'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
