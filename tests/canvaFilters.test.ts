import { describe, expect, it } from 'vitest';
import { createStarterLibrary } from '../model/defaults';
import {
  collectDescendantFolderIds,
  computeSidebarCounts,
  filterAndSortItems,
  findDuplicateHashes,
} from '../model/filters';
import type { CanvaFilterState } from '../model/types';

const EMPTY_FILTER: CanvaFilterState = {
  query: '',
  kind: 'all',
  tag: null,
  colorHex: null,
};

describe('canva filtering, smart folders, duplicates, and sidebar counts', () => {
  const now = 1_700_000_000_000;
  const lib = createStarterLibrary(now);

  it('computes accurate sidebar counts including nested folders', () => {
    const counts = computeSidebarCounts(lib.items, lib.folders, lib.smartFolders);
    expect(counts.all).toBe(lib.items.length);
    expect(counts.uncategorized).toBeGreaterThan(0);
    expect(counts.untagged).toBeGreaterThan(0);
    expect(counts.aiPending).toBe(3);
    expect(counts.favorites).toBe(5);
    // Parent folder "Posters" includes items directly in Posters and in nested "Editorial"
    expect(counts.byFolder['folder_posters']).toBeGreaterThanOrEqual(
      counts.byFolder['folder_editorial']
    );
    expect(counts.bySmartFolder['sf_dark']).toBeGreaterThan(0);
    expect(counts.bySmartFolder['sf_type']).toBe(2);
  });

  it('collects nested descendant folder ids recursively', () => {
    const scope = collectDescendantFolderIds(lib.folders, 'folder_posters');
    expect(scope.has('folder_posters')).toBe(true);
    expect(scope.has('folder_editorial')).toBe(true);
    expect(scope.has('folder_mobile')).toBe(false);
  });

  it('detects exact SHA-256 duplicates across library items', () => {
    const withDupes = [
      { ...lib.items[0], sha256: 'abc123' },
      { ...lib.items[1], sha256: 'abc123' },
      { ...lib.items[2], sha256: 'unique999' },
    ];
    const dupes = findDuplicateHashes(withDupes);
    expect(dupes.has('abc123')).toBe(true);
    expect(dupes.has('unique999')).toBe(false);

    const filtered = filterAndSortItems({
      items: withDupes,
      folders: lib.folders,
      smartFolders: lib.smartFolders,
      nav: { type: 'section', section: 'duplicates' },
      filter: EMPTY_FILTER,
      sortBy: 'newest',
      randomSeed: 1,
      now,
    });
    expect(filtered).toHaveLength(2);
  });

  it('filters by search query, kind, tag, and color similarity', () => {
    const byQuery = filterAndSortItems({
      items: lib.items,
      folders: lib.folders,
      smartFolders: lib.smartFolders,
      nav: { type: 'section', section: 'all' },
      filter: { ...EMPTY_FILTER, query: 'bauhaus' },
      sortBy: 'newest',
      randomSeed: 1,
      now,
    });
    expect(byQuery).toHaveLength(1);
    expect(byQuery[0].id).toBe('ref_12');

    const byRed = filterAndSortItems({
      items: lib.items,
      folders: lib.folders,
      smartFolders: lib.smartFolders,
      nav: { type: 'section', section: 'all' },
      filter: { ...EMPTY_FILTER, colorHex: '#dc2626' },
      sortBy: 'hue',
      randomSeed: 1,
      now,
    });
    expect(byRed.some((i) => i.id === 'ref_12')).toBe(true);
  });
});
