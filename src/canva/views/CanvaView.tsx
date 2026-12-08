/**
 * CanvaView — Canva 2.0 Visual Reference Library & Spatial Moodboards.
 *
 * Orchestrates the Reflo-inspired layout:
 * - Left sidebar (library, Cmd+F search, smart views, boards, smart folders,
 *   nested folders, bottom AI Analysis status widget)
 * - Borderless topbar (back/forward, title, count, sort, 4 view modes, zoom slider,
 *   import/add/filter/inspector)
 * - Main stage: Justified Rows | Masonry Waterfall | Uniform Grid | Explore 2D Infinite Canvas | Spatial Moodboard
 * - Collapsible Right Inspector & Blurred QuickLook Lightbox
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Folder,
  FolderPlus,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  PanelLeft,
  PanelRight,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { WindowQuickSearch } from '../../ui/WindowQuickSearch';
import type { QuickSearchItem } from '../../ui/quickSearchModel';
import { useApplyTheme } from '../../ui/useApplyTheme';
import type { CanvaToolEvent } from '../agent/canvaTools';
import { installCanvaExtensionBridge } from '../agent';
import { CanvaAllBoardsView, CanvaBoardCanvas } from '../components/CanvaBoardCanvas';
import { CanvaCreateModal, type CanvaModalSpec } from '../components/CanvaCreateModal';
import { CanvaEmptyState } from '../components/CanvaEmptyState';
import { CanvaExploreCanvas } from '../components/CanvaExploreCanvas';
import { CanvaGalleryView } from '../components/CanvaGalleryView';
import { CanvaInspector } from '../components/CanvaInspector';
import { CanvaLightbox } from '../components/CanvaLightbox';
import { CanvaListView } from '../components/CanvaListView';
import { CanvaSidebar } from '../components/CanvaSidebar';
import { CanvaTagManagerView } from '../components/CanvaTagManagerView';
import { CanvaTopBar, type QuickCreateKind } from '../components/CanvaTopBar';
import { CanvaWatchedFoldersModal } from '../components/CanvaWatchedFoldersModal';
import {
  openCanvaFolderContextMenu,
  openCanvaItemContextMenu,
  openCanvaMultiItemContextMenu,
  openCanvaSmartFolderContextMenu,
  openCanvaWorkspaceContextMenu,
} from '../components/canvaContextMenu';
import { useCanvaAiQueue } from '../hooks/useCanvaAiQueue';
import { useCanvaImport } from '../hooks/useCanvaImport';
import { useCanvaLibrary } from '../hooks/useCanvaLibrary';
import { useCanvaShortcuts } from '../hooks/useCanvaShortcuts';
import { useCanvaWatchedFolders } from '../hooks/useCanvaWatchedFolders';
import { isItemHiddenByLock } from '../model/filters';
import { normalizeTagList } from '../model/folderTags';
import { getItemMediaSrc } from '../model/persistence';
import type { CanvaFolder, CanvaItem, CanvaSmartFolder, CanvaSmartSection } from '../model/types';

interface CanvaPointerDrag {
  itemId: string;
  title: string;
  thumbSrc: string | null;
  x: number;
  y: number;
  overFolderId: string | null;
  overItemId: string | null;
}

function findDropFolderAtPoint(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y);
  const target = el?.closest<HTMLElement>('[data-drop-folder-id]');
  return target?.dataset.dropFolderId ?? null;
}

function findDropCardAtPoint(x: number, y: number, selfId: string): string | null {
  const el = document.elementFromPoint(x, y);
  const target = el?.closest<HTMLElement>('[data-canva-card-id]');
  const id = target?.dataset.canvaCardId ?? null;
  return id && id !== selfId ? id : null;
}

const SECTION_LABELS: Record<CanvaSmartSection, string> = {
  all: 'All',
  uncategorized: 'Unsorted',
  untagged: 'Untagged',
  recent: 'Recently Used',
  random: 'Random Shuffle',
  'ai-pending': 'AI Pending Confirmation',
  duplicates: 'Duplicates',
  favorites: 'Starred',
  trash: 'Trash',
};

function makeManualId(): string {
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function CanvaView() {
  useApplyTheme();

  const lib = useCanvaLibrary();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const selectionAnchorRef = useRef<string | null>(null);
  const [bulkTagDraft, setBulkTagDraft] = useState('');
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [modalSpec, setModalSpec] = useState<CanvaModalSpec | null>(null);
  const [scatterMode, setScatterMode] = useState(false);
  const [scatterSeed, setScatterSeed] = useState(1);
  const [watchedModalOpen, setWatchedModalOpen] = useState(false);
  const [dragState, setDragState] = useState<CanvaPointerDrag | null>(null);
  const [unlockingFolderId, setUnlockingFolderId] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const stateRef = useRef(lib.state);
  stateRef.current = lib.state;

  const selectedItemId = selectedItemIds[selectedItemIds.length - 1] ?? null;
  const selectedIdSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);

  const setSelectedItemId = useCallback((id: string | null) => {
    setSelectedItemIds(id ? [id] : []);
    selectionAnchorRef.current = id;
  }, []);

  const handleStartItemDrag = useCallback(
    (item: CanvaItem, x: number, y: number) => {
      const count = selectedIdSet.has(item.id) ? selectedItemIds.length : 1;
      setDragState({
        itemId: item.id,
        title: count > 1 ? `${count} items` : item.title || 'Untitled',
        thumbSrc: getItemMediaSrc(item, false),
        x,
        y,
        overFolderId: findDropFolderAtPoint(x, y),
        overItemId: findDropCardAtPoint(x, y, item.id),
      });
    },
    [selectedIdSet, selectedItemIds.length]
  );

  useEffect(() => {
    if (!dragState) return;
    const handleMove = (e: PointerEvent) => {
      const overFolderId = findDropFolderAtPoint(e.clientX, e.clientY);
      const overItemId = overFolderId
        ? null
        : findDropCardAtPoint(e.clientX, e.clientY, dragState.itemId);
      setDragState((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY, overFolderId, overItemId } : null
      );
    };
    const handleUp = (e: PointerEvent) => {
      const targetFolderId = findDropFolderAtPoint(e.clientX, e.clientY);
      if (targetFolderId) {
        const idsToAssign =
          selectedIdSet.has(dragState.itemId) && selectedItemIds.length > 1
            ? selectedItemIds
            : [dragState.itemId];
        lib.assignItemsToFolder(idsToAssign, targetFolderId);
      } else {
        const targetItemId = findDropCardAtPoint(e.clientX, e.clientY, dragState.itemId);
        if (targetItemId) {
          lib.reorderItems(dragState.itemId, targetItemId);
        }
      }
      setDragState(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragState, lib]);

  const importer = useCanvaImport({
    nav: lib.nav,
    addItems: lib.addItems,
    createFolder: lib.createFolder,
  });

  const aiStatus = useCanvaAiQueue({
    items: lib.state.items,
    folders: lib.state.folders,
    smartFolders: lib.state.smartFolders,
    includeSubfolders: lib.includeSubfolders,
    lockedFolderIds: lib.lockedFolderIds,
    aiPaused: lib.state.aiPaused,
    mutate: lib.mutate,
  });

  const watched = useCanvaWatchedFolders({
    watchedFolders: lib.watchedFolders,
    items: lib.state.items,
    folders: lib.state.folders,
    addItems: lib.addItems,
    removeItemsByPaths: lib.removeItemsByPaths,
    createFolder: lib.createFolder,
    addWatchedFolder: lib.addWatchedFolder,
    assignFolderToMatchingPaths: lib.assignFolderToMatchingPaths,
    markWatchedFolderSynced: lib.markWatchedFolderSynced,
  });

  const { addItems, updateItem, deleteItem, createFolder, deleteFolder, createBoard, addItemToBoard } = lib;

  // Wire live library snapshot & tool mutation events for Grove's builtin Canva agent
  useEffect(() => {
    installCanvaExtensionBridge(() => stateRef.current);
    const onToolApplied = (e: Event) => {
      const detail = (e as CustomEvent<CanvaToolEvent>).detail;
      if (!detail) return;
      if (detail.type === 'canva_create_item' && detail.payload?.item) {
        addItems([detail.payload.item as CanvaItem]);
      } else if (detail.type === 'canva_update_item' && detail.payload?.id) {
        updateItem(String(detail.payload.id), detail.payload.patch as Partial<CanvaItem>);
      } else if (detail.type === 'canva_delete_item' && detail.payload?.id) {
        deleteItem(String(detail.payload.id));
      } else if (detail.type === 'canva_manage_folder' && detail.payload) {
        if (detail.payload.action === 'create') {
          createFolder(
            String(detail.payload.name ?? 'New Folder'),
            typeof detail.payload.parentId === 'string' ? detail.payload.parentId : null
          );
        } else if (detail.payload.action === 'delete' && detail.payload.id) {
          deleteFolder(String(detail.payload.id));
        }
      } else if (detail.type === 'canva_manage_board' && detail.payload) {
        if (detail.payload.action === 'create') {
          createBoard(String(detail.payload.name ?? 'Moodboard'));
        } else if (
          detail.payload.action === 'add_item' &&
          detail.payload.boardId &&
          detail.payload.itemId
        ) {
          const x = typeof detail.payload.x === 'number' ? detail.payload.x : undefined;
          const y = typeof detail.payload.y === 'number' ? detail.payload.y : undefined;
          addItemToBoard(
            String(detail.payload.boardId),
            String(detail.payload.itemId),
            x !== undefined && y !== undefined ? { x, y } : undefined
          );
        }
      }
    };
    document.addEventListener('canva:tool-applied', onToolApplied);
    return () => {
      document.removeEventListener('canva:tool-applied', onToolApplied);
      installCanvaExtensionBridge(null);
    };
  }, [addItemToBoard, addItems, createBoard, createFolder, deleteFolder, deleteItem, updateItem]);

  useCanvaShortcuts({
    visibleItems: lib.visibleItems,
    selectedItemId,
    hasSelection: selectedItemIds.length > 0,
    setSelectedItemId,
    lightboxItemId,
    setLightboxItemId,
    onFocusSearch: () => {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    },
    onSetViewMode: lib.setViewMode,
    onDeleteItem: lib.deleteItem,
    onDeleteSelected: () => lib.deleteItems(selectedItemIds),
    onSelectAll: () => {
      if (lib.visibleItems.length > 0) {
        setSelectedItemIds(lib.visibleItems.map((i) => i.id));
        selectionAnchorRef.current = lib.visibleItems[0].id;
      }
    },
    onUndo: lib.undo,
    onRedo: lib.redo,
    onCloseModals: () => setModalSpec(null),
  });

  const itemsById = useMemo(
    () => new Map(lib.state.items.map((item) => [item.id, item])),
    [lib.state.items]
  );

  const selectedItem = selectedItemId ? itemsById.get(selectedItemId) ?? null : null;

  const lightboxIndex = useMemo(
    () => (lightboxItemId ? lib.visibleItems.findIndex((i) => i.id === lightboxItemId) : -1),
    [lib.visibleItems, lightboxItemId]
  );
  const lightboxItem =
    lightboxIndex >= 0
      ? lib.visibleItems[lightboxIndex]
      : lightboxItemId
        ? itemsById.get(lightboxItemId) ?? null
        : null;

  const nav = lib.nav;
  const activeBoard =
    nav.type === 'board'
      ? lib.state.boards.find((b) => b.id === nav.boardId) ?? null
      : null;

  const isBoardMode = nav.type === 'board' || nav.type === 'all-boards';
  const isTagManagerMode = nav.type === 'tag-manager';
  const isTrashMode = nav.type === 'section' && nav.section === 'trash';

  const childFolders = useMemo(() => {
    if (nav.type !== 'folder') return [];
    return lib.state.folders.filter((f) => f.parentId === nav.folderId);
  }, [nav, lib.state.folders]);

  const headerTitle = useMemo(() => {
    if (nav.type === 'section') return SECTION_LABELS[nav.section];
    if (nav.type === 'tag-manager') return 'Tag Manager';
    if (nav.type === 'folder') {
      return lib.state.folders.find((f) => f.id === nav.folderId)?.name ?? 'Folder';
    }
    if (nav.type === 'smart-folder') {
      return (
        lib.state.smartFolders.find((sf) => sf.id === nav.smartFolderId)?.name ?? 'Smart Folder'
      );
    }
    if (nav.type === 'all-boards') return 'All Boards';
    return activeBoard?.name ?? 'Board';
  }, [activeBoard?.name, nav, lib.state.folders, lib.state.smartFolders]);

  const handleScanCurrentScope = useCallback(() => {
    aiStatus.scanScopeWithMambo(lib.nav, lib.visibleItems, headerTitle);
  }, [aiStatus, headerTitle, lib.nav, lib.visibleItems]);

  const hasActiveFilters =
    lib.filter.kind !== 'all' ||
    Boolean(lib.filter.tag) ||
    Boolean(lib.filter.colorHex) ||
    lib.filter.shape !== 'all' ||
    lib.filter.minRating > 0 ||
    Boolean(lib.filter.format) ||
    lib.filter.sizeRange !== 'all' ||
    Boolean(lib.filter.query.trim());

  const handleViewModeChange = useCallback(
    (mode: typeof lib.state.viewMode) => {
      setScatterMode(false);
      lib.setViewMode(mode);
    },
    [lib]
  );

  const handleToggleScatter = useCallback(() => {
    setScatterMode((prev) => {
      if (!prev) setScatterSeed((s) => s + 1);
      return !prev;
    });
  }, []);

  const handleUpdateRating = useCallback(
    (id: string, rating: number) => {
      lib.updateItem(id, { rating });
    },
    [lib]
  );

  const handleSortColumn = useCallback(
    (key: typeof lib.state.sortBy) => {
      if (lib.state.sortBy === key) {
        lib.toggleSortDir();
      } else {
        lib.setSortBy(key);
      }
    },
    [lib]
  );

  const handleSelectItem = useCallback(
    (id: string, e?: React.MouseEvent) => {
      if (e && (e.metaKey || e.ctrlKey)) {
        setSelectedItemIds((prev) =>
          prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
        );
        selectionAnchorRef.current = id;
        return;
      }
      if (e && e.shiftKey) {
        const anchor = selectionAnchorRef.current ?? selectedItemId;
        if (anchor) {
          const startIdx = lib.visibleItems.findIndex((i) => i.id === anchor);
          const endIdx = lib.visibleItems.findIndex((i) => i.id === id);
          if (startIdx !== -1 && endIdx !== -1) {
            const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
            setSelectedItemIds(lib.visibleItems.slice(lo, hi + 1).map((i) => i.id));
            return;
          }
        }
      }
      setSelectedItemIds([id]);
      selectionAnchorRef.current = id;
    },
    [lib.visibleItems, selectedItemId]
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      const target = itemsById.get(id);
      if (target) lib.updateItem(id, { favorite: !target.favorite });
    },
    [itemsById, lib]
  );

  const handleContextMenuItem = useCallback(
    (item: CanvaItem) => {
      if (selectedIdSet.has(item.id) && selectedItemIds.length > 1) {
        const selectedItems = selectedItemIds
          .map((id) => itemsById.get(id))
          .filter((i): i is CanvaItem => Boolean(i));
        if (selectedItems.length > 1) {
          openCanvaMultiItemContextMenu(selectedItems, {
            folders: lib.state.folders,
            onAssignFolder: (folderId) => lib.assignItemsToFolder(selectedItemIds, folderId),
            onSetFavorite: (favorite) => lib.updateItems(selectedItemIds, () => ({ favorite })),
            onDelete: () => {
              lib.deleteItems(selectedItemIds);
              setSelectedItemId(null);
            },
            onRestore: () => selectedItemIds.forEach((id) => lib.restoreItem(id)),
          });
          return;
        }
      }

      setSelectedItemId(item.id);
      openCanvaItemContextMenu(item, {
        folders: lib.state.folders,
        onOpenLightbox: setLightboxItemId,
        onInspect: (id) => {
          setSelectedItemId(id);
          setInspectorOpen(true);
        },
        onEditItem: (target) => setModalSpec({ type: 'edit-item', item: target }),
        onToggleFavorite: handleToggleFavorite,
        onUpdateRating: handleUpdateRating,
        onToggleFolder: (target, folderId) => {
          const exists = target.folderIds.includes(folderId);
          if (exists) {
            lib.updateItem(target.id, {
              folderIds: target.folderIds.filter((id) => id !== folderId),
            });
          } else {
            lib.assignItemToFolder(target.id, folderId);
          }
        },
        onAnalyzeItem: (id) => void aiStatus.reanalyzeItem(id),
        onDelete: (id) => {
          lib.deleteItem(id);
          if (selectedItemId === id) setSelectedItemId(null);
        },
        onRestore: lib.restoreItem,
      });
    },
    [
      aiStatus,
      handleToggleFavorite,
      handleUpdateRating,
      itemsById,
      lib,
      selectedIdSet,
      selectedItemId,
      selectedItemIds,
      setSelectedItemId,
    ]
  );

  const requestUnlockFolder = useCallback(
    async (folderId: string, reason?: string): Promise<boolean> => {
      if (unlockingFolderId) return false;
      setUnlockingFolderId(folderId);
      setUnlockError(null);
      try {
        const res = await lib.unlockFolderWithAuth(folderId, reason);
        if (!res.ok) {
          setUnlockError(res.error ?? 'Authentification macOS refusée.');
          return false;
        }
        return true;
      } finally {
        setUnlockingFolderId(null);
      }
    },
    [lib, unlockingFolderId]
  );

  const handleNavigate = useCallback(
    (target: Parameters<typeof lib.navigate>[0]) => {
      setUnlockError(null);
      lib.navigate(target);
      if (target.type === 'folder' && lib.lockedFolderIds.has(target.folderId)) {
        void requestUnlockFolder(target.folderId);
      }
    },
    [lib, requestUnlockFolder]
  );

  const handleLockFolderNow = useCallback(
    (folderId: string) => {
      lib.lockFolderNow(folderId);
      setSelectedItemId(null);
      setLightboxItemId(null);
    },
    [lib, setSelectedItemId]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string) => {
      if (lib.lockedFolderIds.has(folderId)) {
        const ok = await requestUnlockFolder(folderId);
        if (!ok) return;
      }
      lib.deleteFolder(folderId);
      if (lib.nav.type === 'folder' && lib.nav.folderId === folderId) {
        lib.navigate({ type: 'section', section: 'all' });
      }
    },
    [lib, requestUnlockFolder]
  );

  const handleDeleteSmartFolder = useCallback(
    (smartFolderId: string) => {
      lib.deleteSmartFolder(smartFolderId);
      if (lib.nav.type === 'smart-folder' && lib.nav.smartFolderId === smartFolderId) {
        lib.navigate({ type: 'section', section: 'all' });
      }
    },
    [lib]
  );

  const handleContextMenuFolder = useCallback(
    (folder: CanvaFolder) => {
      const linked = lib.watchedFolders.find((w) => w.folderId === folder.id);
      const isLocked = lib.lockedFolderIds.has(folder.id);
      const isProtectedUnlocked = Boolean(folder.locked && !isLocked);
      openCanvaFolderContextMenu(folder, {
        isLocked,
        isProtectedUnlocked,
        onUnlock: () => void requestUnlockFolder(folder.id),
        onLockNow: () => handleLockFolderNow(folder.id),
        onToggleLockProtection: (target) => {
          void (async () => {
            if (target.locked) {
              if (lib.lockedFolderIds.has(target.id)) {
                const ok = await requestUnlockFolder(
                  target.id,
                  `Désactiver le verrouillage de « ${target.name} »`
                );
                if (!ok) return;
              }
              lib.updateFolder(target.id, { locked: false });
            } else {
              lib.updateFolder(target.id, { locked: true });
              handleLockFolderNow(target.id);
            }
          })();
        },
        onRename: (target) => {
          void (async () => {
            if (lib.lockedFolderIds.has(target.id)) {
              const ok = await requestUnlockFolder(target.id);
              if (!ok) return;
            }
            setModalSpec({
              type: 'edit-folder',
              folder: target,
              linkedPath: linked?.path ?? null,
            });
          })();
        },
        onNewSubfolder: (parentId) => setModalSpec({ type: 'folder', parentId }),
        onSyncLinkedFolder: linked ? () => void watched.syncFolder(linked) : undefined,
        onDelete: (id) => void handleDeleteFolder(id),
      });
    },
    [handleDeleteFolder, handleLockFolderNow, lib, requestUnlockFolder, watched]
  );

  const handleContextMenuSmartFolder = useCallback(
    (smartFolder: CanvaSmartFolder) => {
      openCanvaSmartFolderContextMenu(smartFolder, {
        onEdit: (target) => setModalSpec({ type: 'edit-smart-folder', smartFolder: target }),
        onDelete: handleDeleteSmartFolder,
      });
    },
    [handleDeleteSmartFolder]
  );

  const handleContextMenuWorkspace = useCallback(() => {
    openCanvaWorkspaceContextMenu({
      scanLabel: headerTitle,
      onImportFiles: () => void importer.pickAndImportFiles(),
      onImportFolder: () => void importer.pickAndImportFolder(),
      onAddUrl: () => setModalSpec({ type: 'url' }),
      onNewNote: () => setModalSpec({ type: 'note' }),
      onNewFolder: () => setModalSpec({ type: 'folder', parentId: null }),
      onScanScope: handleScanCurrentScope,
    });
  }, [handleScanCurrentScope, headerTitle, importer]);

  const activeFolderIds = lib.nav.type === 'folder' ? [lib.nav.folderId] : [];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCreateQuickItem = (kind: QuickCreateKind) => setModalSpec({ type: kind });

  const quickSearchItems = useMemo<QuickSearchItem[]>(() => {
    const actionItems: QuickSearchItem[] = [
      {
        id: 'canva-import-files',
        label: 'Importer des fichiers…',
        group: 'Actions',
        icon: <Upload className="h-3.5 w-3.5" />,
        onSelect: () => void importer.pickAndImportFiles(),
      },
      {
        id: 'canva-new-board',
        label: 'Nouveau moodboard…',
        group: 'Actions',
        icon: <Plus className="h-3.5 w-3.5" />,
        onSelect: () => setModalSpec({ type: 'board' }),
      },
      {
        id: 'canva-new-folder',
        label: 'Nouveau dossier…',
        group: 'Actions',
        icon: <FolderPlus className="h-3.5 w-3.5" />,
        onSelect: () => setModalSpec({ type: 'folder', parentId: null }),
      },
      {
        id: 'canva-toggle-sidebar',
        label: sidebarOpen ? 'Masquer la barre latérale' : 'Afficher la barre latérale',
        shortcut: '⌘B',
        group: 'Actions',
        icon: <PanelLeft className="h-3.5 w-3.5" />,
        onSelect: () => setSidebarOpen((v) => !v),
      },
      {
        id: 'canva-toggle-inspector',
        label: inspectorOpen ? "Masquer l'inspecteur" : "Afficher l'inspecteur",
        group: 'Actions',
        icon: <PanelRight className="h-3.5 w-3.5" />,
        onSelect: () => setInspectorOpen((v) => !v),
      },
    ];

    const sectionItems: QuickSearchItem[] = (
      Object.entries(SECTION_LABELS) as [CanvaSmartSection, string][]
    ).map(([id, label]) => ({
      id: `canva-sec-${id}`,
      label,
      group: 'Sections',
      icon: <Sparkles className="h-3.5 w-3.5" />,
      onSelect: () => lib.navigate({ type: 'section', section: id }),
    }));

    const boardItems: QuickSearchItem[] = [
      {
        id: 'canva-all-boards',
        label: 'All Boards',
        badge: lib.state.boards.length,
        group: 'Moodboards',
        icon: <LayoutDashboard className="h-3.5 w-3.5" />,
        onSelect: () => lib.navigate({ type: 'all-boards' }),
      },
      ...lib.state.boards.map((board) => ({
        id: `canva-board-${board.id}`,
        label: board.name,
        badge: board.placements.length,
        group: 'Moodboards',
        icon: <LayoutDashboard className="h-3.5 w-3.5" />,
        onSelect: () => lib.navigate({ type: 'board', boardId: board.id }),
      })),
    ];

    const smartFolderItems: QuickSearchItem[] = lib.state.smartFolders.map((sf) => ({
      id: `canva-sf-${sf.id}`,
      label: sf.name,
      badge: lib.counts.bySmartFolder[sf.id] ?? 0,
      group: 'Smart Folders',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
      onSelect: () => lib.navigate({ type: 'smart-folder', smartFolderId: sf.id }),
    }));

    const folderItems: QuickSearchItem[] = lib.state.folders.map((folder) => {
      const isLocked = lib.lockedFolderIds.has(folder.id);
      return {
        id: `canva-folder-${folder.id}`,
        label: folder.name,
        badge: isLocked ? undefined : (lib.counts.byFolder[folder.id] ?? 0),
        group: 'Dossiers',
        icon: isLocked ? <Lock className="h-3.5 w-3.5" /> : <Folder className="h-3.5 w-3.5" />,
        onSelect: () => handleNavigate({ type: 'folder', folderId: folder.id }),
      };
    });

    const refItems: QuickSearchItem[] = lib.state.items
      .filter((item) => !isItemHiddenByLock(item, lib.lockedFolderIds))
      .slice(0, 80)
      .map((item) => ({
      id: `canva-item-${item.id}`,
      label: item.title || 'Sans titre',
      subtitle: item.tags.length > 0 ? `#${item.tags.slice(0, 3).join(' #')}` : item.ai?.description ?? item.kind,
      keywords: [...item.tags, item.ai?.description ?? '', item.notes ?? ''],
      group: 'Références',
      icon: <ImageIcon className="h-3.5 w-3.5" />,
      onSelect: () => {
        if (isBoardMode) {
          lib.navigate({ type: 'section', section: 'all' });
        }
        setSelectedItemId(item.id);
        setLightboxItemId(item.id);
      },
    }));

    return [
      ...actionItems,
      ...sectionItems,
      ...boardItems,
      ...smartFolderItems,
      ...folderItems,
      ...refItems,
    ];
  }, [handleNavigate, importer, inspectorOpen, isBoardMode, lib, sidebarOpen]);

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          importer.setDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          importer.setDraggingOver(false);
        }
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length > 0) {
          e.preventDefault();
          importer.setDraggingOver(false);
          void importer.importBrowserFiles(e.dataTransfer.files);
        } else {
          importer.setDraggingOver(false);
        }
      }}
      className="grove-glass-window relative flex h-screen w-screen overflow-hidden rounded-[var(--radius-window,16px)] font-sans text-foreground"
    >
      {/* Left Navigation Sidebar */}
      {sidebarOpen ? (
        <CanvaSidebar
          nav={lib.nav}
          onNavigate={handleNavigate}
          counts={lib.counts}
          folders={lib.state.folders}
          lockedFolderIds={lib.lockedFolderIds}
          onLockFolder={handleLockFolderNow}
          watchedFolders={lib.watchedFolders}
          smartFolders={lib.state.smartFolders}
          aiStatus={aiStatus}
          aiPaused={lib.state.aiPaused}
          onToggleAiPaused={() => lib.setAiPaused(!lib.state.aiPaused)}
          onCollapse={() => setSidebarOpen(false)}
          onOpenNewFolder={(parentId = null) => setModalSpec({ type: 'folder', parentId })}
          onOpenNewSmartFolder={() => setModalSpec({ type: 'smart-folder' })}
          onDeleteFolder={(id) => void handleDeleteFolder(id)}
          onDeleteSmartFolder={handleDeleteSmartFolder}
          onContextMenuFolder={handleContextMenuFolder}
          onContextMenuSmartFolder={handleContextMenuSmartFolder}
          dragOverFolderId={dragState?.overFolderId ?? null}
        />
      ) : null}

      {/* Center Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
        <CanvaTopBar
          title={headerTitle}
          itemCount={
            lib.nav.type === 'all-boards'
              ? lib.state.boards.length
              : lib.nav.type === 'tag-manager'
                ? lib.counts.allTags.length
                : activeBoard
                  ? activeBoard.placements.length
                  : lib.visibleItems.length
          }
          isBoardMode={isBoardMode || isTagManagerMode}
          sidebarOpen={sidebarOpen}
          onExpandSidebar={() => setSidebarOpen(true)}
          canGoBack={lib.canGoBack}
          canGoForward={lib.canGoForward}
          onGoBack={lib.goBack}
          onGoForward={lib.goForward}
          viewMode={lib.state.viewMode}
          onViewModeChange={handleViewModeChange}
          sortBy={lib.state.sortBy}
          onSortChange={lib.setSortBy}
          sortDir={lib.sortDir}
          onToggleSortDir={lib.toggleSortDir}
          density={lib.state.density}
          onDensityChange={lib.setDensity}
          gap={lib.gap}
          onGapChange={lib.setGap}
          subfolderDisplay={lib.subfolderDisplay}
          onSubfolderDisplayChange={lib.setSubfolderDisplay}
          includeSubfolders={lib.includeSubfolders}
          onToggleIncludeSubfolders={lib.toggleIncludeSubfolders}
          itemInfo={lib.itemInfo}
          onChangeItemInfo={lib.updateItemInfo}
          scatterMode={scatterMode}
          onToggleScatter={handleToggleScatter}
          watchedCount={lib.watchedFolders.filter((w) => w.enabled).length}
          onOpenWatchedFolders={() => setWatchedModalOpen(true)}
          filter={lib.filter}
          onFilterChange={lib.setFilter}
          allTags={lib.counts.allTags}
          allFormats={lib.counts.allFormats}
          folders={lib.state.folders}
          activeFolderId={lib.nav.type === 'folder' ? lib.nav.folderId : null}
          onSelectFolder={(folderId) =>
            handleNavigate(
              folderId ? { type: 'folder', folderId } : { type: 'section', section: 'all' }
            )
          }
          onScanScope={handleScanCurrentScope}
          aiScanning={aiStatus.isRunning}
          activeScanLabel={aiStatus.scanLabel}
          scanScopeLabel={headerTitle}
          scanScopeCount={lib.visibleItems.length}
          searchQuery={lib.filter.query}
          onSearchChange={(query) => lib.setFilter((prev) => ({ ...prev, query }))}
          searchInputRef={searchInputRef}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
          inspectorOpen={inspectorOpen}
          onToggleInspector={() => setInspectorOpen((v) => !v)}
          importingStatus={importer.importingStatus}
          onImportFiles={() => void importer.pickAndImportFiles()}
          onImportFolder={() => void importer.pickAndImportFolder()}
          onOpenCreateModal={handleCreateQuickItem}
        />

        {/* Inset Rounded Workspace Sheet */}
        <div
          className={`grove-window-sheet mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] bg-background transition-[margin] duration-200 ease-out ${
            sidebarOpen ? 'ml-0' : 'ml-2'
          } ${inspectorOpen ? 'mr-0' : 'mr-2'}`}
        >
          {/* Trash Action Strip */}
          {isTrashMode && lib.visibleItems.length > 0 ? (
            <div className="flex items-center justify-between border-b border-border/50 bg-foreground/[0.02] px-4 py-2 text-[11px]">
              <span className="text-muted-foreground">
                Items in Trash are hidden from your library. Click an item to restore or delete permanently.
              </span>
              <button
                type="button"
                onClick={lib.emptyTrash}
                className="rounded-md bg-foreground/10 px-2.5 py-1 font-medium text-foreground hover:bg-foreground/20 cursor-pointer"
              >
                Empty Trash
              </button>
            </div>
          ) : null}

          {/* Subfolders Strip (Hide | Tiles | Compact) */}
          {childFolders.length > 0 && lib.subfolderDisplay !== 'hide' ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-border/40 px-4 py-2.5">
              {childFolders.map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => lib.navigate({ type: 'folder', folderId: sf.id })}
                  className={
                    lib.subfolderDisplay === 'compact'
                      ? 'inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-foreground/[0.04] px-2.5 py-1 text-[11px] text-foreground hover:bg-foreground/10 cursor-pointer'
                      : 'flex min-w-[140px] items-center justify-between gap-3 rounded-xl border border-border/60 bg-foreground/[0.04] px-3 py-2 text-[12px] text-foreground hover:bg-foreground/10 cursor-pointer'
                  }
                >
                  <span className="flex items-center gap-1.5 truncate font-medium">
                    <Folder className="h-3.5 w-3.5 opacity-75" />
                    <span className="truncate">{sf.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {lib.counts.byFolder[sf.id] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {/* Active Viewport */}
          {isTagManagerMode ? (
            <CanvaTagManagerView
              allTags={lib.counts.allTags}
              onSelectTag={(tag) => {
                lib.setFilter((prev) => ({ ...prev, tag }));
                lib.navigate({ type: 'section', section: 'all' });
              }}
              onRenameTag={lib.renameTag}
              onDeleteTag={lib.deleteTagGlobal}
            />
          ) : lib.nav.type === 'all-boards' ? (
            <CanvaAllBoardsView
              boards={lib.state.boards}
              itemsById={itemsById}
              onOpenBoard={(boardId) => lib.navigate({ type: 'board', boardId })}
              onCreateBoard={() => setModalSpec({ type: 'board' })}
              onDeleteBoard={lib.deleteBoard}
            />
          ) : activeBoard ? (
            <CanvaBoardCanvas
              board={activeBoard}
              allItems={lib.state.items}
              itemsById={itemsById}
              selectedItemId={selectedItemId}
              onSelectItem={setSelectedItemId}
              onOpenLightbox={setLightboxItemId}
              onToggleFavorite={handleToggleFavorite}
              onContextMenuItem={handleContextMenuItem}
              onUpdateBoard={lib.updateBoard}
              onAddItemToBoard={lib.addItemToBoard}
            />
          ) : lib.nav.type === 'folder' && lib.lockedFolderIds.has(lib.nav.folderId) ? (
            (() => {
              const lockedFolderId = lib.nav.folderId;
              const lockedFolder = lib.state.folders.find((f) => f.id === lockedFolderId);
              const busy = unlockingFolderId === lockedFolderId;
              return (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center select-none">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border/70 bg-foreground/[0.04] text-foreground">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[14px] font-semibold text-foreground">
                      {lockedFolder?.name ?? 'Dossier'} verrouillé
                    </h3>
                    <p className="max-w-xs text-[12px] leading-relaxed text-muted-foreground">
                      Authentification macOS requise (Touch ID ou mot de passe) pour afficher ce dossier.
                    </p>
                  </div>
                  {unlockError ? (
                    <div className="max-w-xs rounded-lg border border-border/70 bg-foreground/[0.05] px-3 py-1.5 text-[11px] text-muted-foreground">
                      {unlockError}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void requestUnlockFolder(lockedFolderId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3.5 py-1.5 text-[12px] font-medium text-background hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      {busy ? 'Authentification…' : 'Déverrouiller avec Touch ID / Mot de passe'}
                    </span>
                  </button>
                </div>
              );
            })()
          ) : lib.visibleItems.length === 0 ? (
            <CanvaEmptyState
              hasFilters={hasActiveFilters}
              onClearFilters={lib.clearFilter}
              onImportFiles={() => void importer.pickAndImportFiles()}
              onImportFolder={() => void importer.pickAndImportFolder()}
              onAddUrl={() => setModalSpec({ type: 'url' })}
            />
          ) : lib.state.viewMode === 'explore' ? (
            <CanvaExploreCanvas
              items={lib.visibleItems}
              density={lib.state.density}
              onDensitySync={lib.setDensity}
              selectedItemId={selectedItemId}
              selectedItemIds={selectedIdSet}
              draggingItemId={dragState?.itemId ?? null}
              dropTargetItemId={dragState?.overItemId ?? null}
              onSelect={handleSelectItem}
              onClearSelection={() => setSelectedItemId(null)}
              onOpenLightbox={setLightboxItemId}
              onToggleFavorite={handleToggleFavorite}
              onContextMenuItem={handleContextMenuItem}
              onStartDrag={handleStartItemDrag}
            />
          ) : lib.state.viewMode === 'list' ? (
            <CanvaListView
              items={lib.visibleItems}
              sortBy={lib.state.sortBy}
              sortDir={lib.sortDir}
              selectedItemId={selectedItemId}
              selectedItemIds={selectedIdSet}
              onSelect={handleSelectItem}
              onClearSelection={() => setSelectedItemId(null)}
              onOpenLightbox={setLightboxItemId}
              onUpdateRating={handleUpdateRating}
              onSortColumn={handleSortColumn}
              onContextMenuItem={handleContextMenuItem}
              onContextMenuBackground={handleContextMenuWorkspace}
            />
          ) : (
            <CanvaGalleryView
              items={lib.visibleItems}
              viewMode={lib.state.viewMode}
              density={lib.state.density}
              gap={lib.gap}
              itemInfo={lib.itemInfo}
              scatterMode={scatterMode}
              scatterSeed={scatterSeed}
              selectedItemId={selectedItemId}
              selectedItemIds={selectedIdSet}
              draggingItemId={dragState?.itemId ?? null}
              dropTargetItemId={dragState?.overItemId ?? null}
              onSelect={handleSelectItem}
              onClearSelection={() => setSelectedItemId(null)}
              onOpenLightbox={setLightboxItemId}
              onToggleFavorite={handleToggleFavorite}
              onContextMenuItem={handleContextMenuItem}
              onContextMenuBackground={handleContextMenuWorkspace}
              onStartDrag={handleStartItemDrag}
            />
          )}

          {/* Floating multi-selection bulk action bar */}
          {selectedItemIds.length > 1 && !isBoardMode && !isTagManagerMode ? (
            <div className="pointer-events-auto absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-border/80 bg-card/95 px-3 py-1.5 text-[11px] text-foreground shadow-2xl backdrop-blur-md">
              <span className="font-semibold tabular-nums">
                {selectedItemIds.length} selected
              </span>
              <span className="h-3.5 w-px bg-border/70" />

              {lib.state.folders.length > 0 ? (
                <select
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    lib.assignItemsToFolder(selectedItemIds, e.target.value);
                  }}
                  className="h-6 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="">Move to folder…</option>
                  {lib.state.folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              ) : null}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = normalizeTagList(bulkTagDraft.split(/[,;]+/));
                  if (parsed.length === 0) return;
                  lib.updateItems(selectedItemIds, (item) => ({
                    tags: normalizeTagList([...item.tags, ...parsed]),
                  }));
                  setBulkTagDraft('');
                }}
                className="flex items-center gap-1"
              >
                <Tag className="h-3 w-3 text-muted-foreground" />
                <input
                  type="text"
                  value={bulkTagDraft}
                  onChange={(e) => setBulkTagDraft(e.target.value)}
                  placeholder="Add tags…"
                  className="h-6 w-28 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
                />
              </form>

              <button
                type="button"
                title="Favorite selected"
                onClick={() => lib.updateItems(selectedItemIds, () => ({ favorite: true }))}
                className="flex h-6 items-center gap-1 rounded-md px-2 text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
              >
                <Star className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Move selected to Trash"
                onClick={() => {
                  lib.deleteItems(selectedItemIds);
                  setSelectedItemId(null);
                }}
                className="flex h-6 items-center gap-1 rounded-md px-2 text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Clear selection"
                onClick={() => setSelectedItemId(null)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Right Details Inspector */}
      {inspectorOpen ? (
        <CanvaInspector
          item={selectedItem}
          folders={lib.state.folders}
          boards={lib.state.boards}
          onUpdate={lib.updateItem}
          onDelete={(id) => {
            lib.deleteItem(id);
            setSelectedItemId(null);
          }}
          onRestore={(id) => lib.restoreItem(id)}
          onOpenLightbox={setLightboxItemId}
          onFilterByColor={(hex) => {
            lib.setFilter((prev) => ({ ...prev, colorHex: hex }));
          }}
          onAcceptAi={lib.acceptAiSuggestion}
          onDismissAi={lib.dismissAiSuggestion}
          onAnalyzeItem={(id) => void aiStatus.reanalyzeItem(id)}
          aiAgentName={aiStatus.agentName}
          aiBusy={aiStatus.isRunning}
          onAddToBoard={lib.addItemToBoard}
          onClose={() => setInspectorOpen(false)}
        />
      ) : null}

      {/* Fullscreen QuickLook / Lightbox Overlay with Filmstrip & Transforms */}
      {lightboxItem ? (
        <CanvaLightbox
          item={lightboxItem}
          items={lib.visibleItems}
          index={Math.max(0, lightboxIndex)}
          total={Math.max(1, lib.visibleItems.length)}
          inspectorOpen={inspectorOpen}
          onToggleInspector={() => setInspectorOpen((v) => !v)}
          onSelectItem={(id) => {
            setLightboxItemId(id);
            setSelectedItemId(id);
          }}
          onUpdateRating={handleUpdateRating}
          onClose={() => setLightboxItemId(null)}
          onPrev={() => {
            if (lib.visibleItems.length <= 1 || lightboxIndex < 0) return;
            const prevIdx =
              (lightboxIndex - 1 + lib.visibleItems.length) % lib.visibleItems.length;
            const id = lib.visibleItems[prevIdx].id;
            setLightboxItemId(id);
            setSelectedItemId(id);
          }}
          onNext={() => {
            if (lib.visibleItems.length <= 1 || lightboxIndex < 0) return;
            const nextIdx = (lightboxIndex + 1) % lib.visibleItems.length;
            const id = lib.visibleItems[nextIdx].id;
            setLightboxItemId(id);
            setSelectedItemId(id);
          }}
          onToggleFavorite={handleToggleFavorite}
        />
      ) : null}

      {/* Create / Organize Modal */}
      {modalSpec ? (
        <CanvaCreateModal
          spec={modalSpec}
          availableTags={lib.counts.allTags.map((t) => t.tag)}
          onClose={() => setModalSpec(null)}
          onSubmitUrl={(url) => void importer.importUrlReference(url)}
          onSubmitNote={(title, notes) => {
            const now = Date.now();
            lib.addItems([
              {
                id: makeManualId(),
                kind: 'note',
                title,
                notes,
                width: 460,
                height: 340,
                dominantColor: '#18181b',
                palette: ['#18181b', '#52525b', '#fafafa'],
                tags: [],
                folderIds: activeFolderIds,
                favorite: false,
                createdAt: now,
                updatedAt: now,
              },
            ]);
          }}
          onSubmitTypography={(title, fontFamily, sampleText, dark) => {
            const now = Date.now();
            lib.addItems([
              {
                id: makeManualId(),
                kind: 'typography',
                title,
                fontFamily,
                sampleText,
                width: 440,
                height: 440,
                dominantColor: dark ? '#18181b' : '#fafafa',
                palette: dark ? ['#18181b', '#fafafa', '#71717a'] : ['#fafafa', '#18181b', '#71717a'],
                tags: ['typography'],
                folderIds: activeFolderIds,
                favorite: false,
                createdAt: now,
                updatedAt: now,
              },
            ]);
          }}
          onSubmitColor={(title, palette) => {
            const now = Date.now();
            lib.addItems([
              {
                id: makeManualId(),
                kind: 'color',
                title,
                width: 520,
                height: 340,
                dominantColor: palette[0] ?? '#18181b',
                palette,
                tags: ['palette'],
                folderIds: activeFolderIds,
                favorite: false,
                createdAt: now,
                updatedAt: now,
              },
            ]);
          }}
          onPickFolderPath={watched.pickWatchFolderPath}
          onSubmitFolder={(name, parentId, linkedPath, tags, locked) => {
            const created = lib.createFolder(name, parentId, tags ?? [], Boolean(locked));
            lib.navigate({ type: 'folder', folderId: created.id });
            if (linkedPath) {
              void watched.addAndSyncFolder(linkedPath, name, created.id);
            }
          }}
          onSubmitEditFolder={(folderId, name, linkedPath, tags, locked) => {
            const wasLocked = Boolean(lib.state.folders.find((f) => f.id === folderId)?.locked);
            lib.updateFolder(folderId, { name, tags: tags ?? [], locked: Boolean(locked) });
            if (locked && !wasLocked) {
              handleLockFolderNow(folderId);
            }
            const existingLinked = lib.watchedFolders.find((w) => w.folderId === folderId);
            if (linkedPath) {
              if (linkedPath !== existingLinked?.path) {
                void watched.addAndSyncFolder(linkedPath, name, folderId);
              }
            } else if (existingLinked) {
              lib.unlinkWatchedFolderByFolderId(folderId);
            }
          }}
          onSubmitSmartFolder={(name, rules) => {
            const created = lib.createSmartFolder({ name, rules });
            lib.navigate({ type: 'smart-folder', smartFolderId: created.id });
          }}
          onSubmitEditSmartFolder={(smartFolderId, name, rules) => {
            lib.updateSmartFolder(smartFolderId, name, rules);
          }}
          onSubmitEditItem={(itemId, patch) => {
            lib.updateItem(itemId, patch);
          }}
          onSubmitBoard={(name) => {
            const created = lib.createBoard(name);
            lib.navigate({ type: 'board', boardId: created.id });
          }}
        />
      ) : null}

      {/* Watched Folders Modal */}
      {watchedModalOpen ? (
        <CanvaWatchedFoldersModal
          watchedFolders={lib.watchedFolders}
          defaultDirs={watched.defaultDirs}
          syncingId={watched.syncingId}
          lastSyncInfo={watched.lastSyncInfo}
          onAddAndSync={watched.addAndSyncFolder}
          onPickCustomFolder={watched.pickAndAddWatchedFolder}
          onSyncFolder={watched.syncFolder}
          onToggleEnabled={lib.toggleWatchedFolder}
          onRemove={lib.removeWatchedFolder}
          onClose={() => setWatchedModalOpen(false)}
        />
      ) : null}

      {/* Drag & drop overlay */}
      {importer.draggingOver ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-foreground/40 bg-card/95 px-10 py-8 shadow-2xl">
            <Upload className="h-6 w-6 text-foreground" />
            <div className="text-[14px] font-semibold text-foreground">
              Drop files to import into Canva
            </div>
            <div className="text-[11px] text-muted-foreground">
              Images, SVGs, and notes are stored locally with auto thumbnails &amp; color palettes
            </div>
          </div>
        </div>
      ) : null}
      {dragState ? (
        <div
          className="pointer-events-none fixed z-50 flex max-w-[240px] items-center gap-2 rounded-xl border border-border/80 bg-card/95 px-2.5 py-1.5 text-[12px] font-medium text-foreground shadow-xl backdrop-blur-md"
          style={{ left: dragState.x + 12, top: dragState.y - 16 }}
        >
          {dragState.thumbSrc ? (
            <img
              src={dragState.thumbSrc}
              alt=""
              className="h-5 w-5 rounded object-cover flex-shrink-0"
            />
          ) : (
            <ImageIcon className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
          )}
          <span className="truncate">{dragState.title}</span>
        </div>
      ) : null}
      <WindowQuickSearch
        items={quickSearchItems}
        open={quickSearchOpen}
        onOpenChange={setQuickSearchOpen}
        placeholder="Rechercher une référence, un moodboard ou un dossier…"
        footerLabel="Canva · ⌘K"
      />
    </div>
  );
}
