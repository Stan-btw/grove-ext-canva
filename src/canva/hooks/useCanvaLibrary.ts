/**
 * Central state manager for Canva 2.0:
 * - Library state + debounced disk persistence
 * - Undo/Redo snapshots
 * - Back/Forward collection navigation stack
 * - CRUD operations for items, folders, smart folders, boards, and AI suggestions
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { createStarterLibrary } from '../model/defaults';
import { computeSidebarCounts, filterAndSortItems } from '../model/filters';
import { loadCanvaLibrary, saveCanvaLibrary } from '../model/persistence';
import type {
  CanvaBoard,
  CanvaBoardPlacement,
  CanvaFilterState,
  CanvaFolder,
  CanvaItem,
  CanvaLibraryState,
  CanvaNavTarget,
  CanvaSmartFolder,
  CanvaSortKey,
  CanvaViewMode,
} from '../model/types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_FILTER: CanvaFilterState = {
  query: '',
  kind: 'all',
  tag: null,
  colorHex: null,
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
        setState(loaded);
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
      mutate((prev) => ({ ...prev, items: [...newItems, ...prev.items] }));
    },
    [mutate]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<CanvaItem>) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item
        ),
      }));
    },
    [mutate]
  );

  const deleteItem = useCallback(
    (id: string) => {
      mutate((prev) => {
        const target = prev.items.find((i) => i.id === id);
        if (target && (target.assetPath || target.thumbPath)) {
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

  const assignItemToFolder = useCallback(
    (itemId: string, folderId: string) => {
      mutate((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.id !== itemId) return item;
          if (item.folderIds.includes(folderId)) return item;
          return { ...item, folderIds: [...item.folderIds, folderId], updatedAt: Date.now() };
        }),
      }));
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
          return {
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
          };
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
    (name: string, parentId: string | null = null): CanvaFolder => {
      const folder: CanvaFolder = {
        id: makeId('folder'),
        name: name.trim() || 'Untitled Folder',
        parentId,
        createdAt: Date.now(),
      };
      mutate((prev) => ({ ...prev, folders: [...prev.folders, folder] }));
      return folder;
    },
    [mutate]
  );

  const deleteFolder = useCallback(
    (folderId: string) => {
      mutate((prev) => ({
        ...prev,
        folders: prev.folders.filter((f) => f.id !== folderId && f.parentId !== folderId),
        items: prev.items.map((i) => ({
          ...i,
          folderIds: i.folderIds.filter((id) => id !== folderId),
        })),
      }));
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
      mutate((prev) => ({ ...prev, smartFolders: [...prev.smartFolders, created] }));
      return created;
    },
    [mutate]
  );

  const deleteSmartFolder = useCallback(
    (smartFolderId: string) => {
      mutate((prev) => ({
        ...prev,
        smartFolders: prev.smartFolders.filter((sf) => sf.id !== smartFolderId),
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

  // ── View preferences ─────────────────────────────────────────────────────
  const setViewMode = useCallback(
    (viewMode: CanvaViewMode) => mutate((prev) => ({ ...prev, viewMode }), false),
    [mutate]
  );
  const setSortBy = useCallback(
    (sortBy: CanvaSortKey) => mutate((prev) => ({ ...prev, sortBy }), false),
    [mutate]
  );
  const setDensity = useCallback(
    (density: number) =>
      mutate((prev) => ({ ...prev, density: Math.max(0, Math.min(100, density)) }), false),
    [mutate]
  );
  const setAiPaused = useCallback(
    (aiPaused: boolean) => mutate((prev) => ({ ...prev, aiPaused }), false),
    [mutate]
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
        randomSeed,
      }),
    [state.items, state.folders, state.smartFolders, nav, filter, state.sortBy, randomSeed]
  );

  const counts = useMemo(
    () => computeSidebarCounts(state.items, state.folders, state.smartFolders),
    [state.items, state.folders, state.smartFolders]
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
    mutate,
    undo,
    redo,
    addItems,
    updateItem,
    deleteItem,
    assignItemToFolder,
    acceptAiSuggestion,
    dismissAiSuggestion,
    createFolder,
    deleteFolder,
    createSmartFolder,
    deleteSmartFolder,
    createBoard,
    updateBoard,
    addItemToBoard,
    deleteBoard,
    setViewMode,
    setSortBy,
    setDensity,
    setAiPaused,
  };
}
