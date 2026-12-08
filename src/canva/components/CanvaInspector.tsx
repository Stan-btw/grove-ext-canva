/**
 * CanvaInspector — Sooty-inspired right details sidebar (Image 3):
 * - Rounded preview
 * - Overlapping circular color swatches + dominant #HEX & %
 * - Editable title, Format · Dimensions · Size subtitle, 5-star rating + quick actions
 * - Modular Bento cards: Tags (with Mambo ✨ trigger), Folders | Note, Link, Dates, Histogram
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
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@grove/ui';
import { getItemFormat } from '../model/filters';
import { getItemMediaSrc } from '../model/persistence';
import type { CanvaBoard, CanvaFolder, CanvaItem } from '../model/types';
import { CanvaRgbHistogram } from './CanvaRgbHistogram';

interface CanvaInspectorProps {
  item: CanvaItem | null;
  folders: CanvaFolder[];
  boards: CanvaBoard[];
  onUpdate: (id: string, patch: Partial<CanvaItem>) => void;
  onDelete: (id: string) => void;
  onRestore?: (id: string) => void;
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
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CanvaInspector({
  item,
  folders,
  boards,
  onUpdate,
  onDelete,
  onRestore,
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
  const [addingTag, setAddingTag] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [showFoldersPicker, setShowFoldersPicker] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activeSwatch, setActiveSwatch] = useState<{ hex: string; pct: number } | null>(null);

  if (!item) {
    return (
      <aside
        style={{ width: 284, minWidth: 284, maxWidth: 284 }}
        className="flex h-full flex-shrink-0 flex-col overflow-hidden bg-transparent p-4 text-[12px] text-foreground/65"
      >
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
          Select a reference card to inspect its colors, tags, folders, and histogram.
        </div>
      </aside>
    );
  }

  const mediaSrc = getItemMediaSrc(item, false);
  const formatLabel = getItemFormat(item);
  const sizeLabel = formatBytes(item.fileSize);
  const swatches = item.palette.length > 0 ? item.palette : [item.dominantColor];
  const weights = [38, 25, 17, 12, 8];
  const weightSum = swatches.reduce((acc, _, idx) => acc + (weights[idx] ?? 6), 0);
  const displaySwatch = activeSwatch ?? {
    hex: swatches[0],
    pct: Math.round(((weights[0] ?? 25) / weightSum) * 100),
  };

  const commitTag = () => {
    const clean = tagDraft.trim().replace(/^#/, '');
    if (!clean) return;
    if (!item.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      onUpdate(item.id, { tags: [...item.tags, clean] });
    }
    setTagDraft('');
    setAddingTag(false);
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
    <aside
      style={{ width: 284, minWidth: 284, maxWidth: 284 }}
      className="flex h-full flex-shrink-0 flex-col overflow-hidden bg-transparent text-foreground select-none"
    >
      {/* Header */}
      <div className="flex h-10 flex-shrink-0 items-center justify-between px-3.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/75">
          Details
        </span>
        <div className="flex items-center gap-0.5">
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
      <div className="min-w-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden px-3 pb-5">
        {/* Visual preview */}
        <div
          onClick={() => onOpenLightbox(item.id)}
          className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl cursor-pointer"
          style={{ backgroundColor: item.dominantColor }}
        >
          {mediaSrc ? (
            <img src={mediaSrc} alt={item.title} className="h-full w-full object-cover" />
          ) : item.kind === 'typography' ? (
            <span
              className="max-w-full truncate px-3 text-5xl font-medium"
              style={{ fontFamily: item.fontFamily || 'inherit' }}
            >
              {item.sampleText || 'Aa'}
            </span>
          ) : (
            <span className="w-full break-words line-clamp-3 px-3 text-center text-[12px] font-medium opacity-75">
              {item.title}
            </span>
          )}
        </div>

        {/* Overlapping circular swatches + #HEX + % (Image 3) */}
        <div className="flex items-center justify-between gap-2 px-0.5 py-0.5">
          <div className="flex items-center -space-x-1.5">
            {swatches.slice(0, 7).map((hex, i) => {
              const pct = Math.round(((weights[i] ?? 6) / weightSum) * 100);
              return (
                <button
                  key={`${hex}-${i}`}
                  type="button"
                  title={`${hex.toUpperCase()} (${pct}%) — Click copy · ⇧ filter`}
                  onMouseEnter={() => setActiveSwatch({ hex, pct })}
                  onMouseLeave={() => setActiveSwatch(null)}
                  onClick={(e) => {
                    if (e.shiftKey) onFilterByColor(hex);
                    else copyColor(hex);
                  }}
                  className="h-6 w-6 rounded-full border-2 border-background transition-transform hover:z-10 hover:scale-115 cursor-pointer"
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
          <div className="flex items-center gap-2 font-mono text-[10.5px] tabular-nums">
            <span className="text-foreground">
              {copiedHex ? 'Copied!' : displaySwatch.hex.toUpperCase()}
            </span>
            <span className="text-muted-foreground">{displaySwatch.pct}%</span>
          </div>
        </div>

        {/* Title + Subtitle + Rating + Action icons (Image 3) */}
        <div className="rounded-xl bg-foreground/[0.04] p-2.5 space-y-2">
          <input
            type="text"
            value={item.title}
            onChange={(e) => onUpdate(item.id, { title: e.target.value })}
            className="w-full bg-transparent text-[13px] font-semibold text-foreground focus:outline-none"
          />
          <div className="truncate font-mono text-[10.5px] text-muted-foreground">
            {formatLabel} · {item.width} × {item.height}
            {sizeLabel ? ` · ${sizeLabel}` : ''}
          </div>
          <div className="flex items-center justify-between pt-0.5">
            {/* 5-star rating */}
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const current = item.rating ?? 0;
                return (
                  <button
                    key={star}
                    type="button"
                    title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                    onClick={() => onUpdate(item.id, { rating: current === star ? 0 : star })}
                    className="p-0.5 text-muted-foreground/45 hover:text-foreground transition-colors cursor-pointer"
                  >
                    <Star
                      className={cn(
                        'h-3.5 w-3.5',
                        star <= current && 'fill-foreground text-foreground'
                      )}
                    />
                  </button>
                );
              })}
            </div>
            {/* Quick action icons */}
            <div className="flex items-center gap-1 text-muted-foreground">
              <button
                type="button"
                title="QuickLook (Space)"
                onClick={() => onOpenLightbox(item.id)}
                className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/10 hover:text-foreground cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              {item.assetPath ? (
                <button
                  type="button"
                  title="Reveal in Finder"
                  onClick={() => window.grove?.showInFinder?.(item.assetPath!)}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                >
                  <Folder className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* AI Description Card */}
        <div className="rounded-xl bg-foreground/[0.04] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Description</span>
            <button
              type="button"
              disabled={aiBusy}
              title={`Describe & tag with ${aiAgentName}`}
              onClick={() => onAnalyzeItem(item.id)}
              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 cursor-pointer"
            >
              {aiBusy ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
            </button>
          </div>
          {item.ai?.description ? (
            <textarea
              rows={3}
              value={item.ai.description}
              onChange={(e) =>
                onUpdate(item.id, {
                  ai: {
                    ...item.ai!,
                    description: e.target.value,
                  },
                })
              }
              className="w-full resize-none rounded bg-transparent text-[11px] leading-relaxed text-foreground/90 focus:outline-none"
            />
          ) : (
            <div className="text-[11px] text-muted-foreground/65">
              No description yet — click ✨ to analyze.
            </div>
          )}
        </div>

        {/* Tags Card */}
        <div className="rounded-xl bg-foreground/[0.04] p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">Tags</span>
          </div>

          {item.ai?.status === 'pending' && item.ai.tags.length > 0 ? (
            <div className="rounded-lg border border-border/60 bg-background/60 p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-foreground">{item.ai.analyzedBy || 'AI'}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onAcceptAi(item.id)}
                    className="flex items-center gap-0.5 rounded bg-foreground px-1.5 py-0.5 font-medium text-background cursor-pointer"
                  >
                    <Check className="h-2.5 w-2.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissAi(item.id)}
                    className="rounded px-1.5 py-0.5 text-muted-foreground hover:bg-foreground/10 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              {item.ai.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {item.ai.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onAcceptAi(item.id, [tag])}
                      className="flex max-w-full items-center gap-0.5 rounded-full border border-border px-1.5 py-0.5 text-[10px] hover:bg-foreground/10 cursor-pointer"
                    >
                      <Plus className="h-2.5 w-2.5 flex-shrink-0" />
                      <span className="truncate">{tag}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {item.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex max-w-full items-center gap-1 rounded-full bg-foreground/[0.08] px-2 py-0.5 text-[11px] text-foreground"
                >
                  <span className="truncate">#{tag}</span>
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="flex-shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {addingTag ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitTag();
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                autoFocus
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onBlur={() => {
                  if (!tagDraft.trim()) setAddingTag(false);
                }}
                placeholder="Tag name…"
                className="h-6 min-w-0 flex-1 rounded-md bg-background/70 px-2 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30"
              />
              <button
                type="submit"
                className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-foreground text-background cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTag(true)}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Add tag</span>
            </button>
          )}
        </div>

        {/* 2-Column Row: Folders | Note (Image 3) */}
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 rounded-xl bg-foreground/[0.04] p-2.5 space-y-1.5">
            <div className="text-[11px] font-medium text-muted-foreground">Folders</div>
            {item.folderIds.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {folders
                  .filter((f) => item.folderIds.includes(f.id))
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggleFolder(f.id)}
                      className="inline-flex max-w-full items-center gap-1 rounded bg-foreground/10 px-1.5 py-0.5 text-[10px] text-foreground hover:bg-foreground/20 cursor-pointer"
                    >
                      <FolderOpen className="h-2.5 w-2.5 flex-shrink-0" />
                      <span className="truncate">{f.name}</span>
                    </button>
                  ))}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => setShowFoldersPicker((v) => !v)}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Plus className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">Add to Folder</span>
            </button>
            {showFoldersPicker ? (
              <div className="mt-1 flex flex-wrap gap-1 pt-1 border-t border-border/40">
                {folders.map((folder) => {
                  const assigned = item.folderIds.includes(folder.id);
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => toggleFolder(folder.id)}
                      className={cn(
                        'max-w-full truncate rounded px-1.5 py-0.5 text-[10px] cursor-pointer',
                        assigned
                          ? 'bg-foreground text-background font-medium'
                          : 'bg-foreground/[0.07] text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {folder.name}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="min-w-0 rounded-xl bg-foreground/[0.04] p-2.5 space-y-1.5">
            <div className="text-[11px] font-medium text-muted-foreground">Note</div>
            {editingNote || item.notes ? (
              <textarea
                rows={2}
                value={item.notes ?? ''}
                onChange={(e) => onUpdate(item.id, { notes: e.target.value })}
                placeholder="Write a note…"
                className="w-full resize-none rounded bg-transparent text-[11px] leading-snug text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingNote(true)}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add a note</span>
              </button>
            )}
          </div>
        </div>

        {/* Paste a link card (Image 3) */}
        <div className="rounded-xl bg-foreground/[0.04] px-2.5 py-2">
          {editingUrl ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdate(item.id, { url: urlDraft.trim() || undefined });
                setEditingUrl(false);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="url"
                autoFocus
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://…"
                className="h-6 min-w-0 flex-1 bg-transparent font-mono text-[11px] text-foreground focus:outline-none"
              />
              <button
                type="submit"
                className="flex-shrink-0 rounded bg-foreground px-2 py-0.5 text-[10px] font-medium text-background cursor-pointer"
              >
                Save
              </button>
            </form>
          ) : item.url ? (
            <div className="flex min-w-0 items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setUrlDraft(item.url ?? '');
                  setEditingUrl(true);
                }}
                className="min-w-0 flex-1 truncate text-left font-mono text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {item.url}
              </button>
              <button
                type="button"
                onClick={() => window.grove?.openUrl?.(item.url!)}
                className="flex-shrink-0 text-foreground hover:opacity-75 cursor-pointer"
              >
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setUrlDraft('');
                setEditingUrl(true);
              }}
              className="flex w-full items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Paste a link</span>
            </button>
          )}
        </div>

        {/* Place on Board (compact) */}
        {boards.length > 0 ? (
          <div className="rounded-xl bg-foreground/[0.04] p-2.5">
            <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">
              Place on Board
            </div>
            <div className="flex flex-wrap gap-1">
              {boards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onAddToBoard(board.id, item.id)}
                  className="flex max-w-full items-center gap-1 rounded-md bg-foreground/[0.06] px-2 py-1 text-[10.5px] text-foreground hover:bg-foreground/12 cursor-pointer"
                >
                  <LayoutDashboard className="h-3 w-3 flex-shrink-0 opacity-70" />
                  <span className="truncate">+ {board.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Added / Modified Dates Card (Image 3) */}
        <div className="rounded-xl bg-foreground/[0.04] p-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-start justify-between gap-2">
            <span className="text-muted-foreground">Added</span>
            <span className="text-right font-mono text-[10.5px] tabular-nums text-foreground">
              {formatTimestamp(item.createdAt)}
            </span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <span className="text-muted-foreground">Modified</span>
            <span className="text-right font-mono text-[10.5px] tabular-nums text-foreground">
              {formatTimestamp(item.updatedAt)}
            </span>
          </div>
        </div>

        {/* RGB Histogram Card with Channel Selector (Image 3) */}
        {mediaSrc ? (
          <CanvaRgbHistogram src={mediaSrc} width={item.width} height={item.height} />
        ) : null}

        {/* Trash / Delete Footer */}
        <div className="flex items-center justify-end gap-2 pt-1">
          {item.trashedAt && onRestore ? (
            <button
              type="button"
              onClick={() => onRestore(item.id)}
              className="flex items-center gap-1 rounded-md bg-foreground/[0.07] px-2.5 py-1 text-[11px] text-foreground hover:bg-foreground/15 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restore</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>{item.trashedAt ? 'Delete permanently' : 'Move to Trash'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
