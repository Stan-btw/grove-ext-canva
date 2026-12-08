/**
 * Native macOS NSMenu context menus for Canva items, workspace, and folders.
 * Every item and submenu specifies an explicit SF Symbol for macOS 27+ rendering.
 */

import { openNativeContextMenu, type ContextMenuEntry } from '@grove/ui';
import type { CanvaFolder, CanvaItem, CanvaSmartFolder } from '../model/types';

export interface CanvaItemContextMenuActions {
  folders: CanvaFolder[];
  onOpenLightbox: (id: string) => void;
  onInspect: (id: string) => void;
  onEditItem: (item: CanvaItem) => void;
  onToggleFavorite: (id: string) => void;
  onUpdateRating: (id: string, rating: number) => void;
  onToggleFolder: (item: CanvaItem, folderId: string) => void;
  onAnalyzeItem: (id: string) => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
}

export interface CanvaMultiItemContextMenuActions {
  folders: CanvaFolder[];
  onAssignFolder: (folderId: string) => void;
  onSetFavorite: (favorite: boolean) => void;
  onDelete: () => void;
  onRestore: () => void;
}

export interface CanvaFolderContextMenuActions {
  isLocked: boolean;
  isProtectedUnlocked: boolean;
  onUnlock?: (folder: CanvaFolder) => void;
  onLockNow?: (folder: CanvaFolder) => void;
  onToggleLockProtection: (folder: CanvaFolder) => void;
  onRename: (folder: CanvaFolder) => void;
  onNewSubfolder: (parentId: string) => void;
  onSyncLinkedFolder?: (folder: CanvaFolder) => void;
  onDelete: (id: string) => void;
}

export interface CanvaSmartFolderContextMenuActions {
  onEdit: (smartFolder: CanvaSmartFolder) => void;
  onDelete: (id: string) => void;
}

export interface CanvaWorkspaceContextMenuActions {
  scanLabel?: string;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onAddUrl: () => void;
  onNewNote: () => void;
  onNewFolder: () => void;
  onScanScope: () => void;
}

interface HostMenuItemInput {
  label: string;
  sfSymbol: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

/**
 * Grove's host `openNativeContextMenu` expects discriminated `type: 'item'` (`onSelect`)
 * and `type: 'submenu'` (`entries`), whereas `@grove/sdk` v1.0.4 types lag behind.
 */
function menuItem(input: HostMenuItemInput): ContextMenuEntry {
  return {
    type: 'item',
    ...input,
  } as unknown as ContextMenuEntry;
}

function menuSubmenu(
  label: string,
  sfSymbol: string,
  entries: ContextMenuEntry[]
): ContextMenuEntry {
  return {
    type: 'submenu',
    label,
    sfSymbol,
    entries,
  } as unknown as ContextMenuEntry;
}

const SEPARATOR: ContextMenuEntry = { type: 'separator' };

export function openCanvaItemContextMenu(
  item: CanvaItem,
  actions: CanvaItemContextMenuActions
): void {
  const folderSubmenu: ContextMenuEntry[] =
    actions.folders.length === 0
      ? [
          menuItem({
            label: 'No folders',
            sfSymbol: 'folder',
            disabled: true,
            onSelect: () => {},
          }),
        ]
      : actions.folders.map((folder) => {
          const assigned = item.folderIds.includes(folder.id);
          return menuItem({
            label: folder.name,
            sfSymbol: assigned ? 'checkmark.circle.fill' : 'folder',
            checked: assigned,
            onSelect: () => actions.onToggleFolder(item, folder.id),
          });
        });

  const ratingSubmenu: ContextMenuEntry[] = [
    menuItem({
      label: 'No Rating',
      sfSymbol: 'xmark.circle',
      checked: (item.rating ?? 0) === 0,
      onSelect: () => actions.onUpdateRating(item.id, 0),
    }),
    ...[1, 2, 3, 4, 5].map((stars) =>
      menuItem({
        label: `${'★'.repeat(stars)} (${stars})`,
        sfSymbol: (item.rating ?? 0) === stars ? 'checkmark.circle.fill' : 'star.fill',
        checked: (item.rating ?? 0) === stars,
        onSelect: () => actions.onUpdateRating(item.id, stars),
      })
    ),
  ];

  const entries: ContextMenuEntry[] = [
    menuItem({
      label: 'Quick Look',
      sfSymbol: 'eye',
      shortcut: 'Space',
      onSelect: () => actions.onOpenLightbox(item.id),
    }),
    menuItem({
      label: 'Inspect Details',
      sfSymbol: 'sidebar.right',
      onSelect: () => actions.onInspect(item.id),
    }),
    menuItem({
      label: 'Edit / Rename…',
      sfSymbol: 'pencil',
      onSelect: () => actions.onEditItem(item),
    }),
    SEPARATOR,
    menuItem({
      label: item.favorite ? 'Remove Star' : 'Star Reference',
      sfSymbol: item.favorite ? 'star.slash' : 'star',
      onSelect: () => actions.onToggleFavorite(item.id),
    }),
    menuSubmenu('Rating', 'star.leadinghalf.filled', ratingSubmenu),
    menuSubmenu('Folders', 'folder', folderSubmenu),
    menuItem({
      label: 'Analyze with AI',
      sfSymbol: 'sparkles',
      onSelect: () => actions.onAnalyzeItem(item.id),
    }),
    SEPARATOR,
    menuItem({
      label: 'Copy Title',
      sfSymbol: 'doc.on.doc',
      onSelect: () => {
        void navigator.clipboard?.writeText(item.url ?? item.assetPath ?? item.title);
      },
    }),
    SEPARATOR,
    ...(item.trashedAt
      ? [
          menuItem({
            label: 'Restore from Trash',
            sfSymbol: 'arrow.uturn.backward',
            onSelect: () => actions.onRestore(item.id),
          }),
          menuItem({
            label: 'Delete Permanently',
            sfSymbol: 'trash',
            danger: true,
            onSelect: () => actions.onDelete(item.id),
          }),
        ]
      : [
          menuItem({
            label: 'Move to Trash',
            sfSymbol: 'trash',
            danger: true,
            onSelect: () => actions.onDelete(item.id),
          }),
        ]),
  ];

  void openNativeContextMenu(entries);
}

export function openCanvaMultiItemContextMenu(
  items: CanvaItem[],
  actions: CanvaMultiItemContextMenuActions
): void {
  const count = items.length;
  const allTrashed = items.every((i) => Boolean(i.trashedAt));
  const allFav = items.every((i) => i.favorite);

  const folderSubmenu: ContextMenuEntry[] =
    actions.folders.length === 0
      ? [
          menuItem({
            label: 'No folders',
            sfSymbol: 'folder',
            disabled: true,
            onSelect: () => {},
          }),
        ]
      : actions.folders.map((folder) =>
          menuItem({
            label: folder.name,
            sfSymbol: 'folder',
            onSelect: () => actions.onAssignFolder(folder.id),
          })
        );

  const entries: ContextMenuEntry[] = [
    menuItem({
      label: `${count} items selected`,
      sfSymbol: 'checkmark.circle',
      disabled: true,
      onSelect: () => {},
    }),
    SEPARATOR,
    menuSubmenu('Add to Folder', 'folder', folderSubmenu),
    menuItem({
      label: allFav ? 'Unfavorite All' : 'Favorite All',
      sfSymbol: allFav ? 'star.slash' : 'star',
      onSelect: () => actions.onSetFavorite(!allFav),
    }),
    SEPARATOR,
    ...(allTrashed
      ? [
          menuItem({
            label: `Restore ${count} Items`,
            sfSymbol: 'arrow.uturn.backward',
            onSelect: actions.onRestore,
          }),
          menuItem({
            label: `Delete ${count} Permanently`,
            sfSymbol: 'trash',
            danger: true,
            onSelect: actions.onDelete,
          }),
        ]
      : [
          menuItem({
            label: `Move ${count} Items to Trash`,
            sfSymbol: 'trash',
            danger: true,
            onSelect: actions.onDelete,
          }),
        ]),
  ];

  void openNativeContextMenu(entries);
}

export function openCanvaFolderContextMenu(
  folder: CanvaFolder,
  actions: CanvaFolderContextMenuActions
): void {
  const entries: ContextMenuEntry[] = [
    ...(actions.isLocked && actions.onUnlock
      ? [
          menuItem({
            label: 'Unlock Folder…',
            sfSymbol: 'lock.open',
            onSelect: () => actions.onUnlock?.(folder),
          }),
          SEPARATOR,
        ]
      : []),
    ...(actions.isProtectedUnlocked && actions.onLockNow
      ? [
          menuItem({
            label: 'Lock Folder Now',
            sfSymbol: 'lock',
            onSelect: () => actions.onLockNow?.(folder),
          }),
        ]
      : []),
    menuItem({
      label: folder.locked ? 'Remove Password Lock…' : 'Lock Folder with Touch ID…',
      sfSymbol: folder.locked ? 'lock.open' : 'lock',
      onSelect: () => actions.onToggleLockProtection(folder),
    }),
    SEPARATOR,
    menuItem({
      label: 'Edit / Link Folder…',
      sfSymbol: 'pencil',
      onSelect: () => actions.onRename(folder),
    }),
    ...(actions.onSyncLinkedFolder
      ? [
          menuItem({
            label: 'Sync Linked Folder',
            sfSymbol: 'arrow.triangle.2.circlepath',
            onSelect: () => actions.onSyncLinkedFolder?.(folder),
          }),
        ]
      : []),
    menuItem({
      label: 'New Subfolder…',
      sfSymbol: 'folder.badge.plus',
      onSelect: () => actions.onNewSubfolder(folder.id),
    }),
    SEPARATOR,
    menuItem({
      label: 'Delete Folder',
      sfSymbol: 'trash',
      danger: true,
      onSelect: () => actions.onDelete(folder.id),
    }),
  ];

  void openNativeContextMenu(entries);
}

export function openCanvaSmartFolderContextMenu(
  smartFolder: CanvaSmartFolder,
  actions: CanvaSmartFolderContextMenuActions
): void {
  const entries: ContextMenuEntry[] = [
    menuItem({
      label: 'Edit Smart Folder…',
      sfSymbol: 'pencil',
      onSelect: () => actions.onEdit(smartFolder),
    }),
    SEPARATOR,
    menuItem({
      label: 'Delete Smart Folder',
      sfSymbol: 'trash',
      danger: true,
      onSelect: () => actions.onDelete(smartFolder.id),
    }),
  ];

  void openNativeContextMenu(entries);
}

export function openCanvaWorkspaceContextMenu(
  actions: CanvaWorkspaceContextMenuActions
): void {
  const entries: ContextMenuEntry[] = [
    menuItem({
      label: 'Import Files…',
      sfSymbol: 'photo.badge.plus',
      onSelect: actions.onImportFiles,
    }),
    menuItem({
      label: 'Import Folder…',
      sfSymbol: 'folder.badge.plus',
      onSelect: actions.onImportFolder,
    }),
    SEPARATOR,
    menuItem({
      label: 'Add URL / Web Clip…',
      sfSymbol: 'link',
      onSelect: actions.onAddUrl,
    }),
    menuItem({
      label: 'New Reference Note…',
      sfSymbol: 'note.text',
      onSelect: actions.onNewNote,
    }),
    SEPARATOR,
    menuItem({
      label: 'New Folder…',
      sfSymbol: 'folder.badge.plus',
      onSelect: actions.onNewFolder,
    }),
    menuItem({
      label: actions.scanLabel ? `Scan ${actions.scanLabel} with AI` : 'Scan Current View with AI',
      sfSymbol: 'sparkles',
      onSelect: actions.onScanScope,
    }),
  ];

  void openNativeContextMenu(entries);
}
