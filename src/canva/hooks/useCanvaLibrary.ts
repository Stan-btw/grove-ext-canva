/**
 * Central state manager for Canva 2.0:
 * - Library state + debounced disk persistence
 * - Undo/Redo snapshots
 * - Back/Forward collection navigation stack
 * - CRUD operations for items, folders, smart folders, boards, and AI suggestions
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { createStarterLibrary } from '../model/defaults';
import {
  applySmartFoldersToItem,
  applySmartFoldersToItems,
  collectDescendantFolderIds,
  computeSidebarCounts,
  filterAndSortItems,
  getLockedFolderIds,
} from '../model/filters';
import { loadCanvaLibrary, saveCanvaLibrary } from '../model/persistence';
import { applyFolderTagsToItem, normalizeTagList } from '../model/folderTags';
import { isPathInsideFolder, normalizeFolderPath } from '../model/watchedPaths';
import type {
  CanvaBoard,
  CanvaBoardPlacement,
  CanvaFilterState,
  CanvaFolder,
  CanvaItem,
  CanvaItemInfoOptions,
  CanvaLibraryState,
  CanvaNavTarget,
  CanvaSmartFolder,
  CanvaSmartFolderRules,
  CanvaSortDir,
  CanvaSortKey,
  CanvaSubfolderDisplay,
  CanvaViewMode,
  CanvaWatchedFolder,
} from '../model/types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_FILTER: CanvaFilterState = {
  query: '',
  kind: 'all',
  tag: null,
  colorHex: null,
  shape: 'all',
  minRating: 0,
  format: null,
  sizeRange: 'all',
};

const DEFAULT_ITEM_INFO: CanvaItemInfoOptions = {
  showTitle: false,
  showSubtitle: false,
  showRating: false,
  showTags: false,
  showColors: false,
  showBadges: true,
};

const MAX_UNDO = 30;

export function useCanvaLibrary() {
  const [state, setState] = useState<CanvaLibraryState>(() => createStarterLibrary());
  const [hydrated, setHydrated] = useState(false);

  const [navHistory, setNavHistory] = useState<CanvaNavTarget[]>([
    { type: 'section', section: 'all' },
  ]);
  const [navIndex, setNavIndex] = useState(0);
  const [filter, setFilter] = useState<CanvaFilterState>(DEFAULT_FILTER);
  const [randomSeed, setRandomSeed] = useState(() => Math.floor(Math.random() * 100_000));
  const [unlockedFolderIds, setUnlockedFolderIds] = useState<Set<string>>(() => new Set());

  const undoStack = useRef<CanvaLibraryState[]>([]);
  const redoStack = useRef<CanvaLibraryState[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSaveRef = useRef(false);

  const nav = useMemo<CanvaNavTarget>(
    () => navHistory[navIndex] ?? { type: 'section', section: 'all' },
    [navHistory, navIndex]
  );

  // Hydrate once from ~/.grove/canva/library.json (or localStorage fallback)
  useEffect(() => {
    let active = true;
    loadCanvaLibrary().then((loaded) => {
      if (!active) return;
      if (loaded) {
        skipNextSaveRef.current = true;
        setState({
          ...loaded,
          items: applySmartFoldersToItems(loaded.items, loaded.smartFolders),
        });
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Reload library when another Grove window (e.g. Files) imports an asset into Canva
  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    let active = true;
    let unlisten: (() => void) | null = null;
    listen('grove://canva-library-updated', () => {
      void loadCanvaLibrary().then((loaded) => {
        if (!active || !loaded) return;
        skipNextSaveRef.current = true;
        setState(loaded);
      });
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
  }, []);

  // Debounced persistence after hydration
  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveCanvaLibrary(state);
    }, 280);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state, hydrated]);

  const mutate = useCallback(
    (updater: (prev: CanvaLibraryState) => CanvaLibraryState, recordUndo = true) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordUndo) {
          undoStack.current = [...undoStack.current.slice(-(MAX_UNDO - 1)), prev];
          redoStack.current = [];
        }
        return next;
      });
    },
    []
  );

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    setState((cur) => {
      redoStack.current.push(cur);
      return prev;
    });
  }, []);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return;
    setState((cur) => {
      undoStack.current.push(cur);
      return next;
    });
  }, []);

  const navigate = useCallback((target: CanvaNavTarget) => {
    if (target.type === 'section' && target.section === 'random') {
      setRandomSeed(Math.floor(Math.random() * 1_000_000));
    }
    setNavHistory((hist) => {
      const sliced = hist.slice(0, navIndex + 1);
      return [...sliced, target];
    });
    setNavIndex((idx) => idx + 1);
  }, [navIndex]);

  const canGoBack = navIndex > 0;
  const canGoForward = navIndex < navHistory.length - 1;

  const goBack = useCallback(() => {
    setNavIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setNavIndex((idx) => Math.min(navHistory.length - 1, idx + 1));
  }, [navHistory.length]);

  // ── Item operations ──────────────────────────────────────────────────────
  const addItems = useCallback(
    (newItems: CanvaItem[]) => {
      if (newItems.length === 0) return;
      mutate((prev) => {
        const withFolderTags = newItems.map((item) =>
          applyFolderTagsToItem(item, prev.folders)
        );
        return {
          ...prev,
          items: [...applySmartFoldersToItems(withFolderTags, prev.smartFolders), ...prev.items],
        };
      });
    },
    [mutate]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<CanvaItem>) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...patch, updatedAt: Date.now() };
          const tagged = patch.folderIds ? applyFolderTagsToItem(next, prev.folders) : next;
          return applySmartFoldersToItem(tagged, prev.smartFolders);
        }),
      }));
    },
    [mutate]
  );

  const updateItems = useCallback(
    (ids: string[], updater: (item: CanvaItem) => Partial<CanvaItem>) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (!idSet.has(item.id)) return item;
          const patch = updater(item);
          const next = { ...item, ...patch, updatedAt: now };
          const tagged = patch.folderIds ? applyFolderTagsToItem(next, prev.folders) : next;
          return applySmartFoldersToItem(tagged, prev.smartFolders);
        }),
      }));
    },
    [mutate]
  );

  const deleteItems = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const now = Date.now();
      mutate((prev) => {
        const nextItems: CanvaItem[] = [];
        for (const item of prev.items) {
          if (!idSet.has(item.id)) {
            nextItems.push(item);
            continue;
          }
          if (!item.trashedAt) {
            nextItems.push({ ...item, trashedAt: now, updatedAt: now });
          } else {
            if (item.assetPath || item.thumbPath) {
              void window.grove?.canva?.deleteAsset?.(item.assetPath, item.thumbPath);
            }
          }
        }
        return {
          ...prev,
          items: nextItems,
          boards: prev.boards.map((b) => ({
            ...b,
            placements: b.placements.filter((p) => !p.itemId || !idSet.has(p.itemId)),
          })),
        };
      });
    },
    [mutate]
  );

  const deleteItem = useCallback(
    (id: string) => {
      mutate((prev) => {
        const target = prev.items.find((i) => i.id === id);
        if (!target) return prev;
        if (!target.trashedAt) {
          return {
            ...prev,
            items: prev.items.map((i) =>
              i.id === id ? { ...i, trashedAt: Date.now() } : i
            ),
          };
        }
        if (target.assetPath || target.thumbPath) {
          void window.grove?.canva?.deleteAsset?.(target.assetPath, target.thumbPath);
        }
        return {
          ...prev,
          items: prev.items.filter((i) => i.id !== id),
          boards: prev.boards.map((b) => ({
            ...b,
            placements: b.placements.filter((p) => p.itemId !== id),
          })),
        };
      });
    },
    [mutate]
  );

  const removeItemsByPaths = useCallback(
    (paths: string[]) => {
      if (paths.length === 0) return;
      const pathSet = new Set(paths);
      mutate((prev) => {
        const removedIds = new Set<string>();
        for (const item of prev.items) {
          if (item.assetPath && pathSet.has(item.assetPath)) {
            removedIds.add(item.id);
            if (item.thumbPath) {
              void window.grove?.canva?.deleteAsset?.(undefined, item.thumbPath);
            }
          }
        }
        if (removedIds.size === 0) return prev;
        return {
          ...prev,
          items: prev.items.filter((i) => !removedIds.has(i.id)),
          boards: prev.boards.map((b) => ({
            ...b,
            placements: b.placements.filter((p) => !p.itemId || !removedIds.has(p.itemId)),
          })),
        };
      }, false);
    },
    [mutate]
  );

  const restoreItem = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === id ? { ...i, trashedAt: undefined, updatedAt: Date.now() } : i
        ),
      }));
    },
    [mutate]
  );

  const emptyTrash = useCallback(() => {
    mutate((prev) => {
      const trashed = prev.items.filter((i) => Boolean(i.trashedAt));
      for (const target of trashed) {
        if (target.assetPath || target.thumbPath) {
          void window.grove?.canva?.deleteAsset?.(target.assetPath, target.thumbPath);
        }
      }
      const trashedIds = new Set(trashed.map((t) => t.id));
      return {
        ...prev,
        items: prev.items.filter((i) => !i.trashedAt),
        boards: prev.boards.map((b) => ({
          ...b,
          placements: b.placements.filter((p) => !p.itemId || !trashedIds.has(p.itemId)),
        })),
      };
    });
  }, [mutate]);

  const renameTag = useCallback(
    (oldTag: string, newTag: string) => {
      const clean = newTag.trim().replace(/^#/, '');
      if (!clean || clean === oldTag) return;
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (!item.tags.includes(oldTag)) return item;
          const nextTags = Array.from(
            new Set(item.tags.map((t) => (t === oldTag ? clean : t)))
          );
          return { ...item, tags: nextTags, updatedAt: Date.now() };
        }),
      }));
    },
    [mutate]
  );

  const deleteTagGlobal = useCallback(
    (tag: string) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.tags.includes(tag)
            ? { ...item, tags: item.tags.filter((t) => t !== tag), updatedAt: Date.now() }
            : item
        ),
      }));
    },
    [mutate]
  );

  const assignItemsToFolder = useCallback(
    (itemIds: string[], folderId: string) => {
      if (itemIds.length === 0) return;
      const idSet = new Set(itemIds);
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (!idSet.has(item.id)) return item;
          const nextFolderIds = item.folderIds.includes(folderId)
            ? item.folderIds
            : [...item.folderIds, folderId];
          const withFolder = applyFolderTagsToItem(
            { ...item, folderIds: nextFolderIds, updatedAt: now },
            prev.folders
          );
          if (
            nextFolderIds === item.folderIds &&
            withFolder.tags === item.tags
          ) {
            return item;
          }
          return applySmartFoldersToItem(withFolder, prev.smartFolders);
        }),
      }));
    },
    [mutate]
  );

  const assignItemToFolder = useCallback(
    (itemId: string, folderId: string) => {
      assignItemsToFolder([itemId], folderId);
    },
    [assignItemsToFolder]
  );

  const reorderItems = useCallback(
    (draggedId: string, targetId: string) => {
      if (draggedId === targetId) return;
      mutate((prev) => {
        const fromIdx = prev.items.findIndex((i) => i.id === draggedId);
        const toIdx = prev.items.findIndex((i) => i.id === targetId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const nextItems = [...prev.items];
        const [moved] = nextItems.splice(fromIdx, 1);
        nextItems.splice(toIdx, 0, moved);
        return {
          ...prev,
          sortBy: 'custom',
          items: nextItems,
        };
      });
    },
    [mutate]
  );

  const acceptAiSuggestion = useCallback(
    (itemId: string, tagSubset?: string[]) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.id !== itemId || !item.ai) return item;
          const tagsToAdd = tagSubset ?? item.ai.tags;
          const mergedTags = Array.from(new Set([...item.tags, ...tagsToAdd]));
          const nextFolders =
            item.ai.folderId && !item.folderIds.includes(item.ai.folderId)
              ? [...item.folderIds, item.ai.folderId]
              : item.folderIds;
          const remaining = tagSubset
            ? item.ai.tags.filter((t) => !tagSubset.includes(t))
            : [];
          const nextWithFolder = applyFolderTagsToItem(
            {
              ...item,
              tags: mergedTags,
              folderIds: nextFolders,
              notes: item.notes?.trim() ? item.notes : item.ai.description,
              ai: {
                ...item.ai,
                tags: remaining,
                status: remaining.length === 0 ? 'accepted' : 'pending',
              },
              updatedAt: Date.now(),
            },
            prev.folders
          );
          return applySmartFoldersToItem(nextWithFolder, prev.smartFolders);
        }),
      }));
    },
    [mutate]
  );

  const dismissAiSuggestion = useCallback(
    (itemId: string) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId && item.ai
            ? { ...item, ai: { ...item.ai, status: 'dismissed' }, updatedAt: Date.now() }
            : item
        ),
      }));
    },
    [mutate]
  );

  // ── Folder / Smart Folder / Board operations ─────────────────────────────
  const createFolder = useCallback(
    (
      name: string,
      parentId: string | null = null,
      tags: string[] = [],
      locked = false
    ): CanvaFolder => {
      const cleanTags = normalizeTagList(tags);
      const folder: CanvaFolder = {
        id: makeId('folder'),
        name: name.trim() || 'Untitled Folder',
        parentId,
        ...(cleanTags.length > 0 ? { tags: cleanTags } : {}),
        ...(locked ? { locked: true } : {}),
        createdAt: Date.now(),
      };
      mutate((prev) => ({ ...prev, folders: [...prev.folders, folder] }));
      if (locked) {
        setUnlockedFolderIds((prev) => new Set([...prev, folder.id]));
      }
      return folder;
    },
    [mutate]
  );

  const updateFolder = useCallback(
    (folderId: string, patch: { name?: string; tags?: string[]; locked?: boolean }) => {
      mutate((prev) => {
        const nextFolders = prev.folders.map((f) => {
          if (f.id !== folderId) return f;
          const nextName = patch.name !== undefined ? patch.name.trim() || f.name : f.name;
          const nextTags =
            patch.tags !== undefined ? normalizeTagList(patch.tags) : f.tags;
          const nextLocked = patch.locked !== undefined ? patch.locked : f.locked;
          return {
            ...f,
            name: nextName,
            ...(nextTags && nextTags.length > 0 ? { tags: nextTags } : { tags: undefined }),
            ...(nextLocked ? { locked: true } : { locked: undefined }),
          };
        });

        const shouldApplyTags = patch.tags !== undefined;
        const now = Date.now();
        const nextItems = shouldApplyTags
          ? prev.items.map((item) => {
              if (item.trashedAt || !item.folderIds.includes(folderId)) return item;
              const tagged = applyFolderTagsToItem(item, nextFolders);
              if (tagged === item) return item;
              return applySmartFoldersToItem({ ...tagged, updatedAt: now }, prev.smartFolders);
            })
          : prev.items;

        return {
          ...prev,
          folders: nextFolders,
          items: nextItems,
        };
      });
    },
    [mutate]
  );

  const unlockFolderWithAuth = useCallback(
    async (folderId: string, reason?: string): Promise<{ ok: boolean; error?: string }> => {
      const target = state.folders.find((f) => f.id === folderId);
      const prompt =
        reason ?? `Déverrouiller le dossier « ${target?.name ?? 'Canva'} »`;
      if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
        return { ok: false, error: 'Authentification macOS disponible uniquement dans Grove.' };
      }
      try {
        await invoke<boolean>('canva_authenticate_owner', { reason: prompt });
        const descendants = collectDescendantFolderIds(state.folders, folderId);
        setUnlockedFolderIds((prev) => {
          const next = new Set(prev);
          for (const id of descendants) next.add(id);
          return next;
        });
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { ok: false, error: message };
      }
    },
    [state.folders]
  );

  const lockFolderNow = useCallback(
    (folderId: string) => {
      const descendants = collectDescendantFolderIds(state.folders, folderId);
      setUnlockedFolderIds((prev) => {
        const next = new Set(prev);
        for (const id of descendants) next.delete(id);
        return next;
      });
      const target = state.folders.find((f) => f.id === folderId);
      if (target && !target.locked) {
        updateFolder(folderId, { locked: true });
      }
    },
    [state.folders, updateFolder]
  );

  const renameFolder = useCallback(
    (folderId: string, name: string) => {
      updateFolder(folderId, { name });
    },
    [updateFolder]
  );

  const deleteFolder = useCallback(
    (folderId: string) => {
      mutate((prev) => {
        const toDelete = new Set<string>([folderId]);
        let added = true;
        while (added) {
          added = false;
          for (const f of prev.folders) {
            if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
              toDelete.add(f.id);
              added = true;
            }
          }
        }
        return {
          ...prev,
          folders: prev.folders.filter((f) => !toDelete.has(f.id)),
          items: prev.items.map((i) => ({
            ...i,
            folderIds: i.folderIds.filter((id) => !toDelete.has(id)),
          })),
          watchedFolders: (prev.watchedFolders ?? []).filter(
            (w) => !w.folderId || !toDelete.has(w.folderId)
          ),
        };
      });
    },
    [mutate]
  );

  const createSmartFolder = useCallback(
    (sf: Omit<CanvaSmartFolder, 'id' | 'createdAt'>): CanvaSmartFolder => {
      const created: CanvaSmartFolder = {
        ...sf,
        id: makeId('sf'),
        createdAt: Date.now(),
      };
      mutate((prev) => {
        const nextSmartFolders = [...prev.smartFolders, created];
        return {
          ...prev,
          smartFolders: nextSmartFolders,
          items: applySmartFoldersToItems(prev.items, [created]),
        };
      });
      return created;
    },
    [mutate]
  );

  const updateSmartFolder = useCallback(
    (smartFolderId: string, name: string, rules: CanvaSmartFolderRules) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      mutate((prev) => {
        const nextSmartFolders = prev.smartFolders.map((sf) =>
          sf.id === smartFolderId ? { ...sf, name: trimmed, rules } : sf
        );
        const updatedSf = nextSmartFolders.find((sf) => sf.id === smartFolderId);
        const strippedItems = prev.items.map((i) =>
          i.folderIds.includes(smartFolderId)
            ? { ...i, folderIds: i.folderIds.filter((id) => id !== smartFolderId) }
            : i
        );
        return {
          ...prev,
          smartFolders: nextSmartFolders,
          items: updatedSf
            ? applySmartFoldersToItems(strippedItems, [updatedSf])
            : strippedItems,
        };
      });
    },
    [mutate]
  );

  const deleteSmartFolder = useCallback(
    (smartFolderId: string) => {
      mutate((prev) => ({
        ...prev,
        smartFolders: prev.smartFolders.filter((sf) => sf.id !== smartFolderId),
        items: prev.items.map((i) =>
          i.folderIds.includes(smartFolderId)
            ? { ...i, folderIds: i.folderIds.filter((id) => id !== smartFolderId) }
            : i
        ),
      }));
    },
    [mutate]
  );

  const createBoard = useCallback(
    (name: string): CanvaBoard => {
      const now = Date.now();
      const board: CanvaBoard = {
        id: makeId('board'),
        name: name.trim() || `Board ${state.boards.length + 1}`,
        placements: [],
        viewport: { x: 0, y: 0, zoom: 1 },
        createdAt: now,
        updatedAt: now,
      };
      mutate((prev) => ({ ...prev, boards: [...prev.boards, board] }));
      return board;
    },
    [mutate, state.boards.length]
  );

  const updateBoard = useCallback(
    (boardId: string, updater: (board: CanvaBoard) => CanvaBoard, recordUndo = true) => {
      mutate(
        (prev) => ({
          ...prev,
          boards: prev.boards.map((b) =>
            b.id === boardId ? { ...updater(b), updatedAt: Date.now() } : b
          ),
        }),
        recordUndo
      );
    },
    [mutate]
  );

  const addItemToBoard = useCallback(
    (boardId: string, itemId: string, pos?: { x: number; y: number }) => {
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return;
      const aspect = Math.max(0.5, Math.min(2.2, item.width / Math.max(1, item.height)));
      const width = 240;
      const height = Math.round(width / aspect);
      updateBoard(boardId, (board) => {
        const maxZ = board.placements.reduce((m, p) => Math.max(m, p.zIndex), 0);
        const offset = (board.placements.length % 6) * 28;
        const placement: CanvaBoardPlacement = {
          id: makeId('bp'),
          itemId,
          x: pos?.x ?? -120 + offset,
          y: pos?.y ?? -90 + offset,
          width,
          height,
          zIndex: maxZ + 1,
        };
        return { ...board, placements: [...board.placements, placement] };
      });
    },
    [state.items, updateBoard]
  );

  const deleteBoard = useCallback(
    (boardId: string) => {
      mutate((prev) => ({ ...prev, boards: prev.boards.filter((b) => b.id !== boardId) }));
    },
    [mutate]
  );

  // ── Watched Folders ──────────────────────────────────────────────────────
  const watchedFolders = state.watchedFolders ?? [];

  const addWatchedFolder = useCallback(
    (
      path: string,
      name?: string,
      minDimension = 128,
      folderId?: string
    ): CanvaWatchedFolder | null => {
      const cleanPath = normalizeFolderPath(path);
      if (!cleanPath) return null;
      const existing = (state.watchedFolders ?? []).find(
        (w) => normalizeFolderPath(w.path) === cleanPath
      );
      if (existing) {
        if (folderId && (existing.folderId !== folderId || !existing.enabled)) {
          const updated: CanvaWatchedFolder = {
            ...existing,
            folderId,
            enabled: true,
          };
          mutate((prev) => ({
            ...prev,
            watchedFolders: (prev.watchedFolders ?? [])
              .filter((w) => w.id === existing.id || w.folderId !== folderId)
              .map((w) => (w.id === existing.id ? updated : w)),
          }));
          return updated;
        }
        return existing;
      }
      const folderName =
        name?.trim() ||
        cleanPath.split(/[\\/]/).filter(Boolean).pop() ||
        'Watched Folder';
      const created: CanvaWatchedFolder = {
        id: makeId('wf'),
        path: cleanPath,
        name: folderName,
        ...(folderId ? { folderId } : {}),
        enabled: true,
        minDimension,
      };
      mutate((prev) => ({
        ...prev,
        watchedFolders: [
          ...(prev.watchedFolders ?? []).filter((w) => !folderId || w.folderId !== folderId),
          created,
        ],
      }));
      return created;
    },
    [mutate, state.watchedFolders]
  );

  const unlinkWatchedFolderByFolderId = useCallback(
    (folderId: string) => {
      mutate((prev) => ({
        ...prev,
        watchedFolders: (prev.watchedFolders ?? []).filter((w) => w.folderId !== folderId),
      }));
    },
    [mutate]
  );

  const assignFolderToMatchingPaths = useCallback(
    (folderId: string, folderPath: string) => {
      const normDir = normalizeFolderPath(folderPath);
      if (!normDir) return;
      mutate((prev) => {
        let changed = false;
        const now = Date.now();
        const nextItems = prev.items.map((item) => {
          if (
            !item.trashedAt &&
            item.assetPath &&
            isPathInsideFolder(item.assetPath, normDir) &&
            !item.folderIds.includes(folderId)
          ) {
            changed = true;
            const withFolder = applyFolderTagsToItem(
              {
                ...item,
                folderIds: [...item.folderIds, folderId],
                updatedAt: now,
              },
              prev.folders
            );
            return applySmartFoldersToItem(withFolder, prev.smartFolders);
          }
          return item;
        });
        return changed ? { ...prev, items: nextItems } : prev;
      });
    },
    [mutate]
  );

  const removeWatchedFolder = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        watchedFolders: (prev.watchedFolders ?? []).filter((w) => w.id !== id),
      }));
    },
    [mutate]
  );

  const toggleWatchedFolder = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        watchedFolders: (prev.watchedFolders ?? []).map((w) =>
          w.id === id ? { ...w, enabled: !w.enabled } : w
        ),
      }));
    },
    [mutate]
  );

  const markWatchedFolderSynced = useCallback(
    (id: string) => {
      mutate(
        (prev) => ({
          ...prev,
          watchedFolders: (prev.watchedFolders ?? []).map((w) =>
            w.id === id ? { ...w, lastSyncedAt: Date.now() } : w
          ),
        }),
        false
      );
    },
    [mutate]
  );

  // ── View preferences ─────────────────────────────────────────────────────
  const sortDir: CanvaSortDir = state.sortDir ?? 'desc';
  const gap = state.gap ?? 10;
  const includeSubfolders = state.includeSubfolders ?? true;
  const subfolderDisplay: CanvaSubfolderDisplay = state.subfolderDisplay ?? 'tiles';
  const itemInfo: CanvaItemInfoOptions = useMemo(
    () => ({ ...DEFAULT_ITEM_INFO, ...(state.itemInfo ?? {}) }),
    [state.itemInfo]
  );

  const setViewMode = useCallback(
    (viewMode: CanvaViewMode) => mutate((prev) => ({ ...prev, viewMode }), false),
    [mutate]
  );
  const setSortBy = useCallback(
    (sortBy: CanvaSortKey) => mutate((prev) => ({ ...prev, sortBy }), false),
    [mutate]
  );
  const toggleSortDir = useCallback(
    () =>
      mutate(
        (prev) => ({ ...prev, sortDir: (prev.sortDir ?? 'desc') === 'desc' ? 'asc' : 'desc' }),
        false
      ),
    [mutate]
  );
  const setDensity = useCallback(
    (density: number) =>
      mutate((prev) => ({ ...prev, density: Math.max(0, Math.min(100, density)) }), false),
    [mutate]
  );
  const setGap = useCallback(
    (nextGap: number) =>
      mutate((prev) => ({ ...prev, gap: Math.max(2, Math.min(28, nextGap)) }), false),
    [mutate]
  );
  const updateItemInfo = useCallback(
    (patch: Partial<CanvaItemInfoOptions>) =>
      mutate(
        (prev) => ({
          ...prev,
          itemInfo: { ...DEFAULT_ITEM_INFO, ...(prev.itemInfo ?? {}), ...patch },
        }),
        false
      ),
    [mutate]
  );
  const toggleIncludeSubfolders = useCallback(
    () =>
      mutate((prev) => ({ ...prev, includeSubfolders: !(prev.includeSubfolders ?? true) }), false),
    [mutate]
  );
  const setSubfolderDisplay = useCallback(
    (next: CanvaSubfolderDisplay) =>
      mutate((prev) => ({ ...prev, subfolderDisplay: next }), false),
    [mutate]
  );
  const setAiPaused = useCallback(
    (aiPaused: boolean) => mutate((prev) => ({ ...prev, aiPaused }), false),
    [mutate]
  );

  const lockedFolderIds = useMemo(
    () => getLockedFolderIds(state.folders, unlockedFolderIds),
    [state.folders, unlockedFolderIds]
  );

  const visibleItems = useMemo(
    () =>
      filterAndSortItems({
        items: state.items,
        folders: state.folders,
        smartFolders: state.smartFolders,
        nav,
        filter,
        sortBy: state.sortBy,
        sortDir,
        includeSubfolders,
        lockedFolderIds,
        randomSeed,
      }),
    [
      state.items,
      state.folders,
      state.smartFolders,
      nav,
      filter,
      state.sortBy,
      sortDir,
      includeSubfolders,
      lockedFolderIds,
      randomSeed,
    ]
  );

  const counts = useMemo(
    () =>
      computeSidebarCounts(
        state.items,
        state.folders,
        state.smartFolders,
        Date.now(),
        lockedFolderIds
      ),
    [state.items, state.folders, state.smartFolders, lockedFolderIds]
  );

  return {
    state,
    hydrated,
    nav,
    navigate,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    filter,
    setFilter,
    clearFilter: useCallback(() => setFilter(DEFAULT_FILTER), []),
    visibleItems,
    counts,
    lockedFolderIds,
    unlockedFolderIds,
    unlockFolderWithAuth,
    lockFolderNow,
    mutate,
    undo,
    redo,
    addItems,
    updateItem,
    updateItems,
    deleteItem,
    deleteItems,
    removeItemsByPaths,
    restoreItem,
    emptyTrash,
    renameTag,
    deleteTagGlobal,
    assignItemToFolder,
    assignItemsToFolder,
    reorderItems,
    acceptAiSuggestion,
    dismissAiSuggestion,
    createFolder,
    updateFolder,
    renameFolder,
    deleteFolder,
    createSmartFolder,
    updateSmartFolder,
    deleteSmartFolder,
    createBoard,
    updateBoard,
    addItemToBoard,
    deleteBoard,
    setViewMode,
    setSortBy,
    sortDir,
    toggleSortDir,
    setDensity,
    gap,
    setGap,
    itemInfo,
    updateItemInfo,
    includeSubfolders,
    toggleIncludeSubfolders,
    subfolderDisplay,
    setSubfolderDisplay,
    watchedFolders,
    addWatchedFolder,
    unlinkWatchedFolderByFolderId,
    assignFolderToMatchingPaths,
    removeWatchedFolder,
    toggleWatchedFolder,
    markWatchedFolderSynced,
    setAiPaused,
  };
}
