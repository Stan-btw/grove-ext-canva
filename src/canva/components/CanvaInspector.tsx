/**
 * CanvaInspector — collapsible right details panel for the selected reference.
 *
 * Allows editing title, notes, URL, folders, tags, confirming/dismissing AI
 * suggestions, clicking palette colors to copy or filter similar, placing on a
 * board, or deleting the reference.
 */

import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  Folder,
  FolderOpen,
  LayoutDashboard,
  Maximize2,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@grove/ui';
import { getItemMediaSrc } from '../model/persistence';
import type { CanvaBoard, CanvaFolder, CanvaItem } from '../model/types';

interface CanvaInspectorProps {
  item: CanvaItem | null;
  folders: CanvaFolder[];
  boards: CanvaBoard[];
  onUpdate: (id: string, patch: Partial<CanvaItem>) => void;
  onDelete: (id: string) => void;
  onOpenLightbox: (id: string) => void;
  onFilterByColor: (hex: string) => void;
  onAcceptAi: (itemId: string, tags?: string[]) => void;
  onDismissAi: (itemId: string) => void;
  onAnalyzeItem: (itemId: string) => void;
  aiAgentName: string;
  aiBusy: boolean;
  onAddToBoard: (boardId: string, itemId: string) => void;
  onClose: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CanvaInspector({
  item,
  folders,
  boards,
  onUpdate,
  onDelete,
  onOpenLightbox,
  onFilterByColor,
  onAcceptAi,
  onDismissAi,
  onAnalyzeItem,
  aiAgentName,
  aiBusy,
  onAddToBoard,
  onClose,
}: CanvaInspectorProps) {
  const [tagDraft, setTagDraft] = useState('');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  if (!item) {
    return (
      <aside className="flex h-full w-[268px] flex-shrink-0 flex-col bg-transparent p-4 text-[12px] text-foreground/65">
        <div className="flex items-center justify-between">
          <span className="font-medium text-foreground">Inspector</span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded hover:bg-foreground/8 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="my-auto text-center text-[11px] opacity-65">
          Select a reference card to inspect its colors, tags, folders, and AI suggestions.
        </div>
      </aside>
    );
  }

  const mediaSrc = getItemMediaSrc(item, false);

  const commitTag = () => {
    const clean = tagDraft.trim().replace(/^#/, '');
    if (!clean) return;
    if (!item.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      onUpdate(item.id, { tags: [...item.tags, clean] });
    }
    setTagDraft('');
  };

  const removeTag = (tag: string) => {
    onUpdate(item.id, { tags: item.tags.filter((t) => t !== tag) });
  };

  const toggleFolder = (folderId: string) => {
    const exists = item.folderIds.includes(folderId);
    onUpdate(item.id, {
      folderIds: exists
        ? item.folderIds.filter((id) => id !== folderId)
        : [...item.folderIds, folderId],
    });
  };

  const copyColor = (hex: string) => {
    void navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1200);
  };

  return (
    <aside className="flex h-full w-[276px] flex-shrink-0 flex-col bg-transparent text-foreground">
      {/* Header */}
      <div className="flex h-11 flex-shrink-0 items-center justify-between px-3.5">
        <span className="text-[12px] font-semibold text-foreground">Inspector</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="QuickLook (Space)"
            onClick={() => onOpenLightbox(item.id)}
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={item.favorite ? 'Unstar' : 'Star'}
            onClick={() => onUpdate(item.id, { favorite: !item.favorite })}
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <Star className={cn('h-3.5 w-3.5', item.favorite && 'fill-foreground text-foreground')} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-3.5 pb-5 space-y-4">
        {/* Visual preview */}
        <div
          onClick={() => onOpenLightbox(item.id)}
          className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-lg cursor-pointer"
          style={{ backgroundColor: item.dominantColor }}
        >
          {mediaSrc ? (
            <img src={mediaSrc} alt={item.title} className="h-full w-full object-contain" />
          ) : item.kind === 'typography' ? (
            <span
              className="text-5xl font-medium"
              style={{ fontFamily: item.fontFamily || 'inherit' }}
            >
              {item.sampleText || 'Aa'}
            </span>
          ) : (
            <span className="px-3 text-center text-[12px] font-medium opacity-75">
              {item.title}
            </span>
          )}
        </div>

        {/* Title */}
        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Title
          </label>
          <input
            type="text"
            value={item.title}
            onChange={(e) => onUpdate(item.id, { title: e.target.value })}
            className="h-7 w-full rounded-md bg-foreground/[0.06] px-2 text-[12px] text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30"
          />
        </div>

        {/* Color palette */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
              Palette
            </span>
            {copiedHex ? (
              <span className="text-[10px] font-mono text-foreground">Copied {copiedHex}</span>
            ) : (
              <span className="text-[10px] text-muted-foreground/60">Click to copy · ⇧ filter</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {(item.palette.length > 0 ? item.palette : [item.dominantColor]).map((hex, i) => (
              <button
                key={`${hex}-${i}`}
                type="button"
                title={`${hex.toUpperCase()} (Shift+Click to filter similar)`}
                onClick={(e) => {
                  if (e.shiftKey) onFilterByColor(hex);
                  else copyColor(hex);
                }}
                className="h-6 flex-1 rounded-md border border-foreground/10 transition-transform hover:scale-105 cursor-pointer"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* AI Suggestions / Analyze with Mambo */}
        {item.ai?.status === 'pending' ? (
          <div className="rounded-lg border border-border bg-foreground/[0.04] p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                <Sparkles className="h-3 w-3" />
                <span>{item.ai.analyzedBy || 'Local'}</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={aiBusy}
                  title={`Re-analyze with ${aiAgentName}`}
                  onClick={() => onAnalyzeItem(item.id)}
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className={cn('h-2.5 w-2.5', aiBusy && 'animate-spin')} />
                </button>
                <button
                  type="button"
                  onClick={() => onAcceptAi(item.id)}
                  className="flex items-center gap-0.5 rounded bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background hover:opacity-90 cursor-pointer"
                >
                  <Check className="h-2.5 w-2.5" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDismissAi(item.id)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-foreground/10 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
            {item.ai.description ? (
              <p className="text-[11px] leading-snug text-muted-foreground">
                {item.ai.description}
              </p>
            ) : null}
            {item.ai.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {item.ai.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onAcceptAi(item.id, [tag])}
                    className="flex items-center gap-0.5 rounded-full border border-border px-2 py-0.5 text-[10px] text-foreground hover:bg-foreground/10 cursor-pointer"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    <span>{tag}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            disabled={aiBusy}
            onClick={() => onAnalyzeItem(item.id)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-foreground/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-foreground/12 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            <span>{aiBusy ? `Analyzing with ${aiAgentName}…` : `Analyze with ${aiAgentName}`}</span>
          </button>
        )}

        {/* Tags */}
        <div>
          <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Tags
          </label>
          <div className="flex flex-wrap gap-1 mb-1.5">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-foreground/[0.08] px-2 py-0.5 text-[11px] text-foreground"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitTag();
            }}
            className="flex gap-1"
          >
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Add tag…"
              className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
            />
            <button
              type="submit"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground/[0.08] text-foreground hover:bg-foreground/15 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
          </form>
        </div>

        {/* Folders */}
        <div>
          <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Folders
          </label>
          <div className="flex flex-wrap gap-1">
            {folders.map((folder) => {
              const assigned = item.folderIds.includes(folder.id);
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className={cn(
                    'flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors cursor-pointer',
                    assigned
                      ? 'bg-foreground text-background font-medium'
                      : 'bg-foreground/[0.06] text-muted-foreground hover:text-foreground'
                  )}
                >
                  {assigned ? <FolderOpen className="h-3 w-3" /> : <Folder className="h-3 w-3" />}
                  <span>{folder.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Add to Board */}
        {boards.length > 0 ? (
          <div>
            <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
              Place on Board
            </label>
            <div className="flex flex-wrap gap-1">
              {boards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onAddToBoard(board.id, item.id)}
                  className="flex items-center gap-1 rounded-md bg-foreground/[0.06] px-2 py-1 text-[11px] text-foreground hover:bg-foreground/12 cursor-pointer"
                >
                  <LayoutDashboard className="h-3 w-3 opacity-70" />
                  <span>+ {board.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Notes */}
        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
            Notes
          </label>
          <textarea
            rows={3}
            value={item.notes ?? ''}
            onChange={(e) => onUpdate(item.id, { notes: e.target.value })}
            placeholder="Add design notes…"
            className="w-full resize-none rounded-md bg-foreground/[0.06] p-2 text-[11px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
          />
        </div>

        {/* Source URL */}
        {item.url ? (
          <div className="flex items-center justify-between gap-2 rounded-md bg-foreground/[0.04] px-2.5 py-1.5 text-[11px]">
            <span className="truncate font-mono text-muted-foreground">{item.url}</span>
            <button
              type="button"
              onClick={() => window.grove?.openUrl?.(item.url!)}
              className="flex-shrink-0 text-foreground hover:opacity-75 cursor-pointer"
            >
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        ) : null}

        {/* File & Dimensions Metadata */}
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-foreground/[0.03] p-2.5 text-[11px]">
          <div>
            <div className="text-[10px] text-muted-foreground/65">Dimensions</div>
            <div className="font-mono text-foreground">
              {item.width} × {item.height}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground/65">Size</div>
            <div className="font-mono text-foreground">{formatBytes(item.fileSize)}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground/65">Type</div>
            <div className="capitalize text-foreground">{item.ext?.toUpperCase() || item.kind}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground/65">Added</div>
            <div className="text-foreground">
              {new Date(item.createdAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* Actions footer */}
        <div className="flex items-center justify-between pt-1">
          {item.assetPath ? (
            <button
              type="button"
              onClick={() => window.grove?.showInFinder?.(item.assetPath!)}
              className="rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
            >
              Reveal in Finder
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
