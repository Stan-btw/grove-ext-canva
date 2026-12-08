/**
 * useCanvaWatchedFolders — links local OS folders (e.g. ~/Pictures, ~/Downloads,
 * ~/Desktop) into Canva without copying the original files, deduplicates by path
 * and SHA-256, and listens to live filesystem events via `notify`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  CanvaFolder,
  CanvaImportedAssetPayload,
  CanvaItem,
  CanvaWatchedFolder,
} from '../model/types';
import { isPathInsideFolder, resolveFolderIdsForPath } from '../model/watchedPaths';

export interface DefaultWatchDir {
  name: string;
  path: string;
}

function makeItemId(): string {
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function linkedAssetToItem(
  asset: CanvaImportedAssetPayload,
  folderIds: string[]
): CanvaItem {
  const now = Date.now();
  const title = asset.filename.replace(/\.[^.]+$/, '') || asset.filename;
  return {
    id: makeItemId(),
    kind: 'image',
    title,
    assetPath: asset.assetPath,
    thumbPath: asset.thumbPath ?? undefined,
    filename: asset.filename,
    ext: asset.ext,
    mimeType: asset.mimeType,
    fileSize: asset.fileSize,
    width: asset.width ?? 640,
    height: asset.height ?? 480,
    sha256: asset.sha256,
    dominantColor: asset.dominantColor ?? '#27272a',
    palette: asset.palette.length > 0 ? asset.palette : ['#27272a'],
    tags: [],
    folderIds,
    favorite: false,
    createdAt: now,
    updatedAt: now,
  };
}

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function useCanvaWatchedFolders(params: {
  watchedFolders: CanvaWatchedFolder[];
  items: CanvaItem[];
  folders: CanvaFolder[];
  addItems: (items: CanvaItem[]) => void;
  removeItemsByPaths: (paths: string[]) => void;
  createFolder: (name: string, parentId?: string | null) => CanvaFolder;
  addWatchedFolder: (
    path: string,
    name?: string,
    minDimension?: number,
    folderId?: string
  ) => CanvaWatchedFolder | null;
  assignFolderToMatchingPaths: (folderId: string, folderPath: string) => void;
  markWatchedFolderSynced: (id: string) => void;
}) {
  const {
    watchedFolders,
    items,
    folders,
    addItems,
    removeItemsByPaths,
    createFolder,
    addWatchedFolder,
    assignFolderToMatchingPaths,
    markWatchedFolderSynced,
  } = params;

  const [defaultDirs, setDefaultDirs] = useState<DefaultWatchDir[]>([]);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [lastSyncInfo, setLastSyncInfo] = useState<string | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const foldersRef = useRef(folders);
  foldersRef.current = folders;
  const watchedRef = useRef(watchedFolders);
  watchedRef.current = watchedFolders;
  const pendingFilesRef = useRef<Set<string>>(new Set());

  // Fetch default macOS folders (~/Pictures, ~/Desktop, ~/Downloads)
  useEffect(() => {
    if (!isTauri()) return;
    invoke<DefaultWatchDir[]>('canva_default_watch_dirs')
      .then((dirs) => {
        if (Array.isArray(dirs)) setDefaultDirs(dirs);
      })
      .catch(() => {});
  }, []);

  // Keep native Rust file watcher in sync with enabled watchedFolders
  const enabledKey = watchedFolders
    .filter((w) => w.enabled)
    .map((w) => w.path)
    .sort()
    .join('|');

  const pruneMissingInFolder = useCallback(
    async (folderPath?: string) => {
      if (!isTauri()) return 0;
      const roots = folderPath
        ? [folderPath]
        : watchedRef.current.filter((w) => w.enabled).map((w) => w.path);
      if (roots.length === 0) return 0;

      const candidates = itemsRef.current
        .map((i) => i.assetPath)
        .filter((p): p is string => {
          if (!p) return false;
          if (p.includes('/.grove/canva/assets/')) return false;
          return roots.some((r) => isPathInsideFolder(p, r));
        });
      if (candidates.length === 0) return 0;

      try {
        const missing = await invoke<string[]>('canva_prune_missing_paths', {
          paths: candidates,
        });
        if (Array.isArray(missing) && missing.length > 0) {
          removeItemsByPaths(missing);
          return missing.length;
        }
      } catch {
        // Older native host binary without canva_prune_missing_paths
      }
      return 0;
    },
    [removeItemsByPaths]
  );

  useEffect(() => {
    if (!isTauri() || !enabledKey) return;
    const paths = enabledKey.split('|');
    void invoke('canva_start_watch_folders', { paths }).catch(() => {});
    const timer = setTimeout(() => {
      void pruneMissingInFolder();
    }, 500);
    return () => clearTimeout(timer);
  }, [enabledKey, pruneMissingInFolder]);

  const ensureCanvaFolder = useCallback(
    (name: string): string => {
      const match = foldersRef.current.find(
        (f) => f.parentId === null && f.name.toLowerCase() === name.toLowerCase()
      );
      if (match) return match.id;
      return createFolder(name, null).id;
    },
    [createFolder]
  );

  // Listen for streaming batches during watched folder scan
  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    let unlisten: (() => void) | null = null;
    listen<CanvaImportedAssetPayload[]>('grove://canva-watched-batch', ({ payload }) => {
      if (!active || !Array.isArray(payload) || payload.length === 0) return;
      const existingPaths = new Set(itemsRef.current.map((i) => i.assetPath).filter(Boolean));
      const existingHashes = new Set(itemsRef.current.map((i) => i.sha256).filter(Boolean));
      const fresh = payload.filter(
        (a) => !existingPaths.has(a.assetPath) && !existingHashes.has(a.sha256)
      );
      if (fresh.length > 0) {
        addItems(
          fresh.map((a) =>
            linkedAssetToItem(a, resolveFolderIdsForPath(a.assetPath, watchedRef.current))
          )
        );
        setLastSyncInfo(`Indexed ${fresh.length} more…`);
      }
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, [addItems]);

  const syncFolder = useCallback(
    async (wf: CanvaWatchedFolder) => {
      if (!isTauri()) return 0;
      setSyncingId(wf.id);
      setLastSyncInfo(`Scanning ${wf.name}…`);
      try {
        await pruneMissingInFolder(wf.path);
        if (wf.folderId) {
          assignFolderToMatchingPaths(wf.folderId, wf.path);
        }
        const existingPaths = itemsRef.current
          .map((i) => i.assetPath)
          .filter((p): p is string => Boolean(p));
        const existingHashes = itemsRef.current
          .map((i) => i.sha256)
          .filter((h): h is string => Boolean(h));

        const res = await invoke<number | CanvaImportedAssetPayload[]>(
          'canva_scan_watched_folder',
          {
            folderPath: wf.path,
            maxDepth: 4,
            minDimension: wf.minDimension ?? 128,
            existingPaths,
            existingHashes,
          }
        );

        let count = 0;
        if (Array.isArray(res)) {
          count = res.length;
          if (res.length > 0) {
            addItems(
              res.map((a) =>
                linkedAssetToItem(
                  a,
                  wf.folderId ? [wf.folderId] : resolveFolderIdsForPath(a.assetPath, watchedRef.current)
                )
              )
            );
          }
        } else if (typeof res === 'number') {
          count = res;
        }
        markWatchedFolderSynced(wf.id);
        setLastSyncInfo(
          count > 0
            ? `Indexed ${count} new image${count > 1 ? 's' : ''} from ${wf.name}`
            : `${wf.name} is up to date`
        );
        return count;
      } catch (err) {
        setLastSyncInfo(`Failed to scan ${wf.name}`);
        console.debug('[canva] watch scan failed', err);
        return 0;
      } finally {
        setSyncingId(null);
      }
    },
    [addItems, assignFolderToMatchingPaths, markWatchedFolderSynced, pruneMissingInFolder]
  );

  const addAndSyncFolder = useCallback(
    async (path: string, name?: string, folderId?: string) => {
      const created = addWatchedFolder(path, name, 128, folderId);
      if (created) {
        watchedRef.current = [
          ...watchedRef.current.filter((w) => w.id !== created.id),
          created,
        ];
        if (created.folderId) {
          assignFolderToMatchingPaths(created.folderId, created.path);
        }
        await syncFolder(created);
      }
    },
    [addWatchedFolder, assignFolderToMatchingPaths, syncFolder]
  );

  const pickWatchFolderPath = useCallback(async (): Promise<string | null> => {
    if (!isTauri()) return null;
    return invoke<string | null>('canva_pick_watch_folder').catch(() => null);
  }, []);

  const pickAndAddWatchedFolder = useCallback(async () => {
    const picked = await pickWatchFolderPath();
    if (picked) {
      await addAndSyncFolder(picked);
    }
  }, [addAndSyncFolder, pickWatchFolderPath]);

  // Listen for live new/modified files from the Rust notify watcher
  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    let unlisten: (() => void) | null = null;

    listen<{ filePath?: string }>('grove://canva-watched-file-added', ({ payload }) => {
      const filePath = payload?.filePath;
      if (!active || !filePath || pendingFilesRef.current.has(filePath)) return;
      if (itemsRef.current.some((i) => i.assetPath === filePath)) return;

      const owner = watchedRef.current.find(
        (w) => w.enabled && isPathInsideFolder(filePath, w.path)
      );
      if (!owner) return;

      pendingFilesRef.current.add(filePath);
      setTimeout(() => {
        if (!active) return;
        void invoke<CanvaImportedAssetPayload | null>('canva_link_file', {
          sourcePath: filePath,
          minDimension: owner.minDimension ?? 128,
        })
          .then((asset) => {
            if (!asset || !active) return;
            if (itemsRef.current.some((i) => i.sha256 === asset.sha256 || i.assetPath === asset.assetPath)) {
              return;
            }
            const folderIds = resolveFolderIdsForPath(asset.assetPath, watchedRef.current);
            const newItem = linkedAssetToItem(asset, folderIds);
            addItems([newItem]);
          })
          .catch(() => {})
          .finally(() => {
            pendingFilesRef.current.delete(filePath);
          });
      }, 450);
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});

    let unlistenRemoved: (() => void) | null = null;
    listen<{ filePath?: string }>('grove://canva-watched-file-removed', ({ payload }) => {
      const filePath = payload?.filePath;
      if (!active || !filePath) return;
      removeItemsByPaths([filePath]);
    })
      .then((fn) => {
        if (active) unlistenRemoved = fn;
        else fn();
      })
      .catch(() => {});

    return () => {
      active = false;
      if (unlisten) unlisten();
      if (unlistenRemoved) unlistenRemoved();
    };
  }, [addItems, ensureCanvaFolder, removeItemsByPaths]);

  return {
    defaultDirs,
    syncingId,
    lastSyncInfo,
    syncFolder,
    addAndSyncFolder,
    pickWatchFolderPath,
    pickAndAddWatchedFolder,
  };
}
