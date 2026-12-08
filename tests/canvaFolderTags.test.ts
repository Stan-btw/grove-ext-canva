import { describe, expect, it } from 'vitest';
import {
  applyFolderTagsToItem,
  mergeFolderTags,
  normalizeTagList,
} from '../src/canva/model/folderTags';
import type { CanvaFolder, CanvaItem } from '../src/canva/model/types';

function makeItem(overrides: Partial<CanvaItem> = {}): CanvaItem {
  return {
    id: 'item_1',
    kind: 'image',
    title: 'Sample',
    width: 400,
    height: 300,
    dominantColor: '#18181b',
    palette: ['#18181b'],
    tags: [],
    folderIds: [],
    favorite: false,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe('folderTags', () => {
  it('normalizes and deduplicates tags case-insensitively', () => {
    expect(normalizeTagList(['#twitter', 'UI', 'twitter', '  design  ', ''])).toEqual([
      'twitter',
      'UI',
      'design',
    ]);
  });

  it('merges tags from assigned folders without duplicating existing tags', () => {
    const folders: CanvaFolder[] = [
      { id: 'f1', name: 'Twitter', parentId: null, tags: ['twitter', 'social'], createdAt: 1 },
      { id: 'f2', name: 'UI', parentId: null, tags: ['ui', 'Twitter'], createdAt: 1 },
    ];
    expect(mergeFolderTags(['inspo', 'twitter'], ['f1', 'f2'], folders)).toEqual([
      'inspo',
      'twitter',
      'social',
      'ui',
    ]);
  });

  it('applyFolderTagsToItem returns same reference when no new tags are needed', () => {
    const folders: CanvaFolder[] = [
      { id: 'f1', name: 'Twitter', parentId: null, tags: ['twitter'], createdAt: 1 },
    ];
    const alreadyTagged = makeItem({ folderIds: ['f1'], tags: ['twitter'] });
    expect(applyFolderTagsToItem(alreadyTagged, folders)).toBe(alreadyTagged);

    const untagged = makeItem({ folderIds: ['f1'], tags: ['hero'] });
    const updated = applyFolderTagsToItem(untagged, folders);
    expect(updated.tags).toEqual(['hero', 'twitter']);
  });
});
