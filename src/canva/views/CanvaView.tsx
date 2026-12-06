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
  PanelLeft,
  PanelRight,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Upload,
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
import { CanvaFilterBar } from '../components/CanvaFilterBar';
import { CanvaGalleryView } from '../components/CanvaGalleryView';
import { CanvaInspector } from '../components/CanvaInspector';
import { CanvaLightbox } from '../components/CanvaLightbox';
import { CanvaSidebar } from '../components/CanvaSidebar';
import { CanvaTopBar, type QuickCreateKind } from '../components/CanvaTopBar';
import { useCanvaAiQueue } from '../hooks/useCanvaAiQueue';
import { useCanvaImport } from '../hooks/useCanvaImport';
import { useCanvaLibrary } from '../hooks/useCanvaLibrary';
import { useCanvaShortcuts } from '../hooks/useCanvaShortcuts';
import type { CanvaItem, CanvaSmartSection } from '../model/types';

const SECTION_LABELS: Record<CanvaSmartSection, string> = {
  all: 'All References',
  uncategorized: 'Uncategorized',
  untagged: 'Untagged',
  recent: 'Recent',
  random: 'Random Shuffle',
  'ai-pending': 'AI Pending Confirmation',
  duplicates: 'Duplicates',
  favorites: 'Starred',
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [modalSpec, setModalSpec] = useState<CanvaModalSpec | null>(null);

  const stateRef = useRef(lib.state);
  stateRef.current = lib.state;

  const importer = useCanvaImport({
    nav: lib.nav,
    addItems: lib.addItems,
    createFolder: lib.createFolder,
  });

  const aiStatus = useCanvaAiQueue({
    items: lib.state.items,
    folders: lib.state.folders,
    aiPaused: lib.state.aiPaused,
    mutate: lib.mutate,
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
    setSelectedItemId,
    lightboxItemId,
    setLightboxItemId,
    onFocusSearch: () => {
      if (!sidebarOpen) setSidebarOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 30);
    },
    onSetViewMode: lib.setViewMode,
    onDeleteItem: lib.deleteItem,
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

  const headerTitle = useMemo(() => {
    if (nav.type === 'section') return SECTION_LABELS[nav.section];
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

  const activeLibraryName =
    (lib.state.libraries ?? []).find((l) => l.id === lib.state.activeLibraryId)?.name ??
    'Design References';

  const hasActiveFilters =
    lib.filter.kind !== 'all' ||
    Boolean(lib.filter.tag) ||
    Boolean(lib.filter.colorHex) ||
    Boolean(lib.filter.query.trim());

  const handleSelectItem = useCallback((id: string) => {
    setSelectedItemId(id);
  }, []);

  const handleToggleFavorite = useCallback(
    (id: string) => {
      const target = itemsById.get(id);
      if (target) lib.updateItem(id, { favorite: !target.favorite });
    },
    [itemsById, lib]
  );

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

    const folderItems: QuickSearchItem[] = lib.state.folders.map((folder) => ({
      id: `canva-folder-${folder.id}`,
      label: folder.name,
      badge: lib.counts.byFolder[folder.id] ?? 0,
      group: 'Dossiers',
      icon: <Folder className="h-3.5 w-3.5" />,
      onSelect: () => lib.navigate({ type: 'folder', folderId: folder.id }),
    }));

    const refItems: QuickSearchItem[] = lib.state.items.slice(0, 80).map((item) => ({
      id: `canva-item-${item.id}`,
      label: item.title || 'Sans titre',
      subtitle: item.tags.length > 0 ? `#${item.tags.slice(0, 3).join(' #')}` : item.kind,
      keywords: [...item.tags, item.notes ?? ''],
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
  }, [importer, inspectorOpen, isBoardMode, lib, sidebarOpen]);

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          importer.setDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) importer.setDraggingOver(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length > 0) {
          e.preventDefault();
          importer.setDraggingOver(false);
          void importer.importBrowserFiles(e.dataTransfer.files);
        }
      }}
      className="grove-glass-window relative flex h-screen w-screen overflow-hidden rounded-[var(--radius-window,16px)] font-sans text-foreground"
    >
      {/* Left Navigation Sidebar */}
      {sidebarOpen ? (
        <CanvaSidebar
          libraryName={activeLibraryName}
          nav={lib.nav}
          onNavigate={lib.navigate}
          searchQuery={lib.filter.query}
          onSearchChange={(query) => lib.setFilter((prev) => ({ ...prev, query }))}
          searchInputRef={searchInputRef}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
          colorFilterActive={Boolean(lib.filter.colorHex) || filterOpen}
          onToggleFilterBar={() => setFilterOpen((v) => !v)}
          counts={lib.counts}
          folders={lib.state.folders}
          smartFolders={lib.state.smartFolders}
          boards={lib.state.boards}
          aiStatus={aiStatus}
          aiPaused={lib.state.aiPaused}
          onToggleAiPaused={() => lib.setAiPaused(!lib.state.aiPaused)}
          onCollapse={() => setSidebarOpen(false)}
          onOpenNewFolder={(parentId = null) => setModalSpec({ type: 'folder', parentId })}
          onOpenNewSmartFolder={() => setModalSpec({ type: 'smart-folder' })}
          onOpenNewBoard={() => setModalSpec({ type: 'board' })}
          onDeleteFolder={lib.deleteFolder}
          onDeleteSmartFolder={lib.deleteSmartFolder}
          onDeleteBoard={(id) => {
            lib.deleteBoard(id);
            if (lib.nav.type === 'board' && lib.nav.boardId === id) {
              lib.navigate({ type: 'all-boards' });
            }
          }}
          onDropItemOnFolder={lib.assignItemToFolder}
        />
      ) : null}

      {/* Center Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
        <CanvaTopBar
          title={headerTitle}
          itemCount={
            lib.nav.type === 'all-boards'
              ? lib.state.boards.length
              : activeBoard
                ? activeBoard.placements.length
                : lib.visibleItems.length
          }
          isBoardMode={isBoardMode}
          sidebarOpen={sidebarOpen}
          onExpandSidebar={() => setSidebarOpen(true)}
          canGoBack={lib.canGoBack}
          canGoForward={lib.canGoForward}
          onGoBack={lib.goBack}
          onGoForward={lib.goForward}
          viewMode={lib.state.viewMode}
          onViewModeChange={lib.setViewMode}
          sortBy={lib.state.sortBy}
          onSortChange={lib.setSortBy}
          density={lib.state.density}
          onDensityChange={lib.setDensity}
          filterOpen={filterOpen}
          hasActiveFilters={hasActiveFilters}
          onToggleFilter={() => setFilterOpen((v) => !v)}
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
          {/* Collapsible Filter Strip */}
          {filterOpen && !isBoardMode ? (
            <CanvaFilterBar
              filter={lib.filter}
              allTags={lib.counts.allTags}
              onChange={lib.setFilter}
              onClear={lib.clearFilter}
            />
          ) : null}

          {/* Active Viewport */}
          {lib.nav.type === 'all-boards' ? (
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
              onUpdateBoard={lib.updateBoard}
              onAddItemToBoard={lib.addItemToBoard}
            />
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
              onSelect={handleSelectItem}
              onClearSelection={() => setSelectedItemId(null)}
              onOpenLightbox={setLightboxItemId}
              onToggleFavorite={handleToggleFavorite}
            />
          ) : (
            <CanvaGalleryView
              items={lib.visibleItems}
              viewMode={lib.state.viewMode}
              density={lib.state.density}
              selectedItemId={selectedItemId}
              onSelect={handleSelectItem}
              onClearSelection={() => setSelectedItemId(null)}
              onOpenLightbox={setLightboxItemId}
              onToggleFavorite={handleToggleFavorite}
            />
          )}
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
          onOpenLightbox={setLightboxItemId}
          onFilterByColor={(hex) => {
            lib.setFilter((prev) => ({ ...prev, colorHex: hex }));
            setFilterOpen(true);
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

      {/* Fullscreen QuickLook / Lightbox Overlay */}
      {lightboxItem ? (
        <CanvaLightbox
          item={lightboxItem}
          index={Math.max(0, lightboxIndex)}
          total={Math.max(1, lib.visibleItems.length)}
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
          onSubmitFolder={(name, parentId) => {
            const created = lib.createFolder(name, parentId);
            lib.navigate({ type: 'folder', folderId: created.id });
          }}
          onSubmitSmartFolder={(name, rules) => {
            const created = lib.createSmartFolder({ name, rules });
            lib.navigate({ type: 'smart-folder', smartFolderId: created.id });
          }}
          onSubmitBoard={(name) => {
            const created = lib.createBoard(name);
            lib.navigate({ type: 'board', boardId: created.id });
          }}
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
