import { describe, expect, it } from 'vitest';
import {
  computeSidebarCounts,
  filterAndSortItems,
  getLockedFolderIds,
  isItemHiddenByLock,
} from '../src/canva/model/filters';
import type { CanvaFilterState, CanvaFolder, CanvaItem } from '../src/canva/model/types';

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

function makeItem(id: string, folderIds: string[], tags: string[] = []): CanvaItem {
  return {
    id,
    kind: 'image',
    title: id,
    width: 400,
    height: 400,
    dominantColor: '#18181b',
    palette: ['#18181b'],
    tags,
    folderIds,
    favorite: true,
    createdAt: 10,
    updatedAt: 10,
  };
}

describe('locked folders privacy filtering', () => {
  const folders: CanvaFolder[] = [
    { id: 'f_pub', name: 'Public', parentId: null, createdAt: 1 },
    { id: 'f_priv', name: 'Private', parentId: null, locked: true, createdAt: 2 },
    { id: 'f_priv_sub', name: 'Private Sub', parentId: 'f_priv', createdAt: 3 },
  ];
  const items: CanvaItem[] = [
    makeItem('public_img', ['f_pub'], ['public']),
    makeItem('private_img', ['f_priv'], ['secret']),
    makeItem('private_sub_img', ['f_priv_sub'], ['nested-secret']),
    makeItem('unsorted_img', [], ['open']),
  ];

  it('propagates lock to descendant subfolders unless explicitly unlocked', () => {
    const locked = getLockedFolderIds(folders, new Set());
    expect(locked.has('f_priv')).toBe(true);
    expect(locked.has('f_priv_sub')).toBe(true);
    expect(locked.has('f_pub')).toBe(false);

    const afterUnlock = getLockedFolderIds(folders, new Set(['f_priv', 'f_priv_sub']));
    expect(afterUnlock.size).toBe(0);
  });

  it('hides locked folder items from All, Favorites, Counts, and folder view while locked', () => {
    const locked = getLockedFolderIds(folders, new Set());
    expect(isItemHiddenByLock(items[1], locked)).toBe(true);
    expect(isItemHiddenByLock(items[0], locked)).toBe(false);

    const allItems = filterAndSortItems({
      items,
      folders,
      smartFolders: [],
      nav: { type: 'section', section: 'all' },
      filter: DEFAULT_FILTER,
      sortBy: 'newest',
      lockedFolderIds: locked,
      randomSeed: 1,
    });
    expect(allItems.map((i) => i.id)).toEqual(['public_img', 'unsorted_img']);

    const lockedFolderView = filterAndSortItems({
      items,
      folders,
      smartFolders: [],
      nav: { type: 'folder', folderId: 'f_priv' },
      filter: DEFAULT_FILTER,
      sortBy: 'newest',
      lockedFolderIds: locked,
      randomSeed: 1,
    });
    expect(lockedFolderView).toEqual([]);

    const counts = computeSidebarCounts(items, folders, [], Date.now(), locked);
    expect(counts.all).toBe(2);
    expect(counts.favorites).toBe(2);
    expect(counts.byFolder['f_priv']).toBe(0);
    expect(counts.allTags.map((t) => t.tag)).not.toContain('secret');
  });

  it('reveals items once unlocked in session', () => {
    const locked = getLockedFolderIds(folders, new Set(['f_priv', 'f_priv_sub']));
    const privView = filterAndSortItems({
      items,
      folders,
      smartFolders: [],
      nav: { type: 'folder', folderId: 'f_priv' },
      filter: DEFAULT_FILTER,
      sortBy: 'newest',
      lockedFolderIds: locked,
      randomSeed: 1,
    });
    expect(privView.map((i) => i.id)).toEqual(['private_img', 'private_sub_img']);
  });
});
