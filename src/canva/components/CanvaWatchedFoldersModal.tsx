/**
 * CanvaWatchedFoldersModal — manage OS Watched Folders (Pictures, Desktop, Downloads,
 * or any custom folder) that index images in-place without copying originals.
 */

import React from 'react';
import {
  Check,
  FolderPlus,
  FolderSync,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@grove/ui';
import type { DefaultWatchDir } from '../hooks/useCanvaWatchedFolders';
import type { CanvaWatchedFolder } from '../model/types';

interface CanvaWatchedFoldersModalProps {
  watchedFolders: CanvaWatchedFolder[];
  defaultDirs: DefaultWatchDir[];
  syncingId: string | null;
  lastSyncInfo: string | null;
  onAddAndSync: (path: string, name?: string) => Promise<void>;
  onPickCustomFolder: () => Promise<void>;
  onSyncFolder: (wf: CanvaWatchedFolder) => Promise<number>;
  onToggleEnabled: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

export function CanvaWatchedFoldersModal({
  watchedFolders,
  defaultDirs,
  syncingId,
  lastSyncInfo,
  onAddAndSync,
  onPickCustomFolder,
  onSyncFolder,
  onToggleEnabled,
  onRemove,
  onClose,
}: CanvaWatchedFoldersModalProps) {
  const watchedPaths = new Set(watchedFolders.map((w) => w.path));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-4 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderSync className="h-4 w-4 text-foreground" />
            <h2 className="text-[13px] font-semibold">Watched Folders</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-[12px]">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Images in watched folders are linked in-place (no duplicate copies), deduplicated by
            SHA-256, filtered to ignore icons (&lt; 128px), and queued for Mambo AI tagging.
          </p>

          {/* Quick-add macOS presets */}
          {defaultDirs.length > 0 ? (
            <div>
              <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
                Quick Add
              </div>
              <div className="flex flex-wrap gap-1.5">
                {defaultDirs.map((dir) => {
                  const added = watchedPaths.has(dir.path);
                  return (
                    <button
                      key={dir.path}
                      type="button"
                      disabled={added || syncingId !== null}
                      onClick={() => void onAddAndSync(dir.path, dir.name)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer disabled:cursor-default',
                        added
                          ? 'border-foreground/20 bg-foreground/10 text-foreground'
                          : 'border-border bg-foreground/[0.03] text-foreground hover:bg-foreground/8'
                      )}
                    >
                      {added ? (
                        <Check className="h-3 w-3 opacity-80" />
                      ) : (
                        <FolderPlus className="h-3 w-3 opacity-70" />
                      )}
                      <span>~/{dir.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={syncingId !== null}
                  onClick={() => void onPickCustomFolder()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-[11px] text-muted-foreground hover:border-foreground/30 hover:text-foreground transition-colors cursor-pointer"
                >
                  <FolderPlus className="h-3 w-3" />
                  <span>Custom Folder…</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void onPickCustomFolder()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2 text-[12px] text-foreground hover:bg-foreground/5 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Choose Folder to Watch…</span>
            </button>
          )}

          {/* Active Watched Folders list */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/75">
                Active Watchers ({watchedFolders.length})
              </span>
              {lastSyncInfo ? (
                <span className="text-[10px] text-muted-foreground">{lastSyncInfo}</span>
              ) : null}
            </div>

            {watchedFolders.length === 0 ? (
              <div className="rounded-xl border border-border/60 bg-foreground/[0.02] px-3 py-5 text-center text-[11px] text-muted-foreground">
                No watched folders yet. Add ~/Pictures or ~/Downloads above to start indexing.
              </div>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {watchedFolders.map((wf) => {
                  const isSyncing = syncingId === wf.id;
                  return (
                    <div
                      key={wf.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-foreground/[0.03] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              wf.enabled ? 'bg-foreground' : 'bg-muted-foreground/40'
                            )}
                          />
                          <span className="truncate font-medium">{wf.name}</span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                          {wf.path}
                        </div>
                      </div>

                      <div className="flex flex-shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={isSyncing}
                          title="Scan & sync now"
                          onClick={() => void onSyncFolder(wf)}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                        >
                          {isSyncing ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          title={wf.enabled ? 'Pause watcher' : 'Resume watcher'}
                          onClick={() => onToggleEnabled(wf.id)}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                        >
                          {wf.enabled ? (
                            <Pause className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Stop watching folder"
                          onClick={() => onRemove(wf.id)}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
