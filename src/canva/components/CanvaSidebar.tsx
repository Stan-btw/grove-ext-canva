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
  FolderSync,
  Image,
  Inbox,
  Loader2,
  Lock,
  LockOpen,
  PanelLeftClose,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { cn } from '@grove/ui';
import type { CanvaAiQueueStatus } from '../hooks/useCanvaAiQueue';
import type { CanvaSidebarCounts } from '../model/filters';
import type {
  CanvaFolder,
  CanvaNavTarget,
  CanvaSmartFolder,
  CanvaSmartSection,
  CanvaWatchedFolder,
} from '../model/types';

interface CanvaSidebarProps {
  nav: CanvaNavTarget;
  onNavigate: (target: CanvaNavTarget) => void;
  counts: CanvaSidebarCounts;
  folders: CanvaFolder[];
  lockedFolderIds?: ReadonlySet<string>;
  onLockFolder?: (folderId: string) => void;
  watchedFolders?: CanvaWatchedFolder[];
  smartFolders: CanvaSmartFolder[];
  aiStatus: CanvaAiQueueStatus;
  aiPaused: boolean;
  onToggleAiPaused: () => void;
  onCollapse: () => void;
  onOpenNewFolder: (parentId?: string | null) => void;
  onOpenNewSmartFolder: () => void;
  onDeleteFolder: (id: string) => void;
  onDeleteSmartFolder: (id: string) => void;
  onContextMenuFolder?: (folder: CanvaFolder) => void;
  onContextMenuSmartFolder?: (smartFolder: CanvaSmartFolder) => void;
  dragOverFolderId?: string | null;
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
    'all' | 'uncategorized' | 'recentlyUsed' | 'trash' | 'duplicates'
  >;
}[] = [
  { id: 'all', label: 'All', icon: Image, countKey: 'all' },
  { id: 'uncategorized', label: 'Unsorted', icon: Inbox, countKey: 'uncategorized' },
  { id: 'recent', label: 'Recently Used', icon: Clock, countKey: 'recentlyUsed' },
  { id: 'trash', label: 'Trash', icon: Trash2, countKey: 'trash' },
  { id: 'duplicates', label: 'Duplicates', icon: Copy, countKey: 'duplicates' },
];

export function CanvaSidebar({
  nav,
  onNavigate,
  counts,
  folders,
  lockedFolderIds,
  onLockFolder,
  watchedFolders = [],
  smartFolders,
  aiStatus,
  aiPaused,
  onToggleAiPaused,
  onCollapse,
  onOpenNewFolder,
  onOpenNewSmartFolder,
  onDeleteFolder,
  onDeleteSmartFolder,
  onContextMenuFolder,
  onContextMenuSmartFolder,
  dragOverFolderId = null,
}: CanvaSidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['folder_posters']));

  const toggleExpand = (id: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderFolderTree = (parentId: string | null, depth = 0) => {
    const children = folders.filter((f) => f.parentId === parentId);
    return children.map((folder) => {
      const subFolders = folders.filter((f) => f.parentId === folder.id);
      const hasChildren = subFolders.length > 0;
      const isExpanded = expandedFolders.has(folder.id);
      const isActive = nav.type === 'folder' && nav.folderId === folder.id;
      const isDropTarget = dragOverFolderId === folder.id;
      const count = counts.byFolder[folder.id] ?? 0;
      const isCurrentlyLocked = Boolean(lockedFolderIds?.has(folder.id));
      const isProtectedUnlocked = Boolean(folder.locked && !isCurrentlyLocked);
      const linkedWatched = watchedFolders.find((w) => w.folderId === folder.id);

      return (
        <div key={folder.id}>
          <div
            data-drop-folder-id={folder.id}
            onClick={() => onNavigate({ type: 'folder', folderId: folder.id })}
            onContextMenu={(e) => {
              if (!onContextMenuFolder) return;
              e.preventDefault();
              e.stopPropagation();
              onContextMenuFolder(folder);
            }}
            data-active={isActive ? 'true' : undefined}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={cn(
              'grove-nav-btn group flex h-7 items-center justify-between gap-1.5 rounded-[7px] pr-2 text-[12px] cursor-pointer',
              isActive
                ? 'text-foreground font-medium'
                : 'text-foreground/70 hover:text-foreground',
              isDropTarget && 'ring-1 ring-foreground/50 bg-foreground/10'
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(folder.id);
                  }}
                  className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded hover:bg-foreground/10"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 opacity-60" />
                  ) : (
                    <ChevronRight className="h-3 w-3 opacity-60" />
                  )}
                </button>
              ) : (
                <span className="w-4 flex-shrink-0" />
              )}
              {isCurrentlyLocked ? (
                <Lock className="h-3.5 w-3.5 flex-shrink-0 opacity-75" />
              ) : isActive || isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 flex-shrink-0 opacity-75" />
              ) : (
                <Folder className="h-3.5 w-3.5 flex-shrink-0 opacity-70" />
              )}
              <span className="truncate">{folder.name}</span>
              {!isCurrentlyLocked && folder.tags && folder.tags.length > 0 ? (
                <span
                  title={`Auto-tags: ${folder.tags.map((t) => `#${t}`).join(', ')}`}
                  className="flex flex-shrink-0 items-center text-[10px] text-muted-foreground/75"
                >
                  #{folder.tags.length}
                </span>
              ) : null}
              {linkedWatched ? (
                <span
                  title={`Linked to ${linkedWatched.path}`}
                  className="flex flex-shrink-0 items-center text-muted-foreground/75"
                >
                  <FolderSync className="h-3 w-3" />
                </span>
              ) : null}
            </div>

            <div className="flex flex-shrink-0 items-center gap-1">
              {isProtectedUnlocked && onLockFolder ? (
                <button
                  type="button"
                  title="Re-lock folder"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLockFolder(folder.id);
                  }}
                  className="flex h-4 w-4 items-center justify-center rounded text-muted-foreground/75 hover:bg-foreground/10 hover:text-foreground"
                >
                  <LockOpen className="h-2.5 w-2.5" />
                </button>
              ) : null}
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
              {isCurrentlyLocked ? (
                <span className="text-[10px] opacity-50" title="Locked folder">
                  •••
                </span>
              ) : (
                <span className="text-[11px] tabular-nums opacity-55">{count}</span>
              )}
            </div>
          </div>
          {hasChildren && isExpanded ? renderFolderTree(folder.id, depth + 1) : null}
        </div>
      );
    });
  };

  const progressPct =
    aiStatus.totalCount > 0
      ? Math.round((aiStatus.analyzedCount / aiStatus.totalCount) * 100)
      : 100;

  return (
    <aside
      style={{ width: 232, minWidth: 232, maxWidth: 232 }}
      className="flex h-full flex-shrink-0 flex-col overflow-hidden bg-transparent text-foreground select-none"
    >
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

      {/* Scrollable navigation rail */}
      <div className="scrollbar-hide min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3 space-y-4">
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
                  'grove-nav-btn flex h-7.5 w-full items-center justify-between gap-2 rounded-[7px] px-2 text-[12.5px] cursor-pointer',
                  isActive
                    ? 'text-foreground font-medium'
                    : 'text-foreground/70 hover:text-foreground'
                )}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <Icon className={cn('h-3.5 w-3.5 flex-shrink-0', isActive ? 'text-foreground' : 'opacity-65')} />
                  <span className="truncate">{sec.label}</span>
                </span>
                {badge !== undefined && badge > 0 ? (
                  <span className="flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] tabular-nums bg-foreground/[0.06] text-foreground/55">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          {/* Tag Manager (Image 1) */}
          <button
            type="button"
            data-active={nav.type === 'tag-manager' ? 'true' : undefined}
            onClick={() => onNavigate({ type: 'tag-manager' })}
            className={cn(
              'grove-nav-btn flex h-7.5 w-full items-center justify-between gap-2 rounded-[7px] px-2 text-[12.5px] cursor-pointer',
              nav.type === 'tag-manager'
                ? 'text-foreground font-medium'
                : 'text-foreground/70 hover:text-foreground'
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Tag
                className={cn(
                  'h-3.5 w-3.5 flex-shrink-0',
                  nav.type === 'tag-manager' ? 'text-foreground' : 'opacity-65'
                )}
              />
              <span className="truncate">Tag Manager</span>
            </span>
            {counts.allTags.length > 0 ? (
              <span className="flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] tabular-nums bg-foreground/[0.06] text-foreground/55">
                {counts.allTags.length}
              </span>
            ) : null}
          </button>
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
            {smartFolders.map((sf) => {
              const isActive = nav.type === 'smart-folder' && nav.smartFolderId === sf.id;
              return (
                <div
                  key={sf.id}
                  data-active={isActive ? 'true' : undefined}
                  onClick={() => onNavigate({ type: 'smart-folder', smartFolderId: sf.id })}
                  onContextMenu={(e) => {
                    if (!onContextMenuSmartFolder) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenuSmartFolder(sf);
                  }}
                  className={cn(
                    'grove-nav-btn group flex h-7 items-center justify-between gap-1.5 rounded-[7px] px-2 text-[12px] cursor-pointer',
                    isActive
                      ? 'text-foreground font-medium'
                      : 'text-foreground/70 hover:text-foreground'
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <SlidersHorizontal className="h-3 w-3 flex-shrink-0 opacity-70" />
                    <span className="truncate">{sf.name}</span>
                  </span>
                  <div className="flex flex-shrink-0 items-center gap-1">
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
      <div className="w-full min-w-0 flex-shrink-0 px-2.5 pb-2.5 pt-1">
        <div className="grove-glass-pill w-full min-w-0 overflow-hidden rounded-[10px] px-2.5 py-2">
          <div className="flex h-5 min-w-0 items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'section', section: 'ai-pending' })}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-medium text-foreground hover:opacity-80 cursor-pointer"
            >
              {aiStatus.isRunning ? (
                <Loader2 className="h-3 w-3 flex-shrink-0 animate-spin opacity-80" />
              ) : (
                <Sparkles className="h-3 w-3 flex-shrink-0 opacity-75" />
              )}
              <span className="truncate whitespace-nowrap">
                {aiStatus.scanScope.kind === 'all'
                  ? `${aiStatus.agentName} · AI`
                  : `${aiStatus.agentName} · ${aiStatus.scanLabel}`}
              </span>
            </button>
            <div className="flex flex-shrink-0 items-center gap-0.5">
              {aiStatus.analyzedCount < aiStatus.totalCount || aiStatus.scanScope.kind !== 'all' ? (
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
          <div className="mt-1 flex h-4 w-full min-w-0 items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="flex-shrink-0 tabular-nums whitespace-nowrap">
              {aiStatus.analyzedCount} / {aiStatus.totalCount}
            </span>
            <span
              className="min-w-0 flex-1 truncate text-right whitespace-nowrap"
              title={aiStatus.lastError ?? aiStatus.currentItemTitle ?? undefined}
            >
              {aiStatus.currentItemTitle
                ? `Analyzing ${aiStatus.currentItemTitle}`
                : aiStatus.isRunning
                  ? `${aiStatus.remainingCount} left…`
                  : aiStatus.lastError
                    ? aiStatus.lastError
                    : aiPaused
                      ? aiStatus.remainingCount > 0
                        ? `Paused (${aiStatus.remainingCount})`
                        : 'Paused'
                      : aiStatus.remainingCount > 0
                        ? `${aiStatus.remainingCount} left`
                        : 'Up to date'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
