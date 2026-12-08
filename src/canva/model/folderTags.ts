/**
 * Pure helpers for associating tags with Canva folders and auto-applying
 * those tags to any items placed inside the folder.
 */

import type { CanvaFolder, CanvaItem } from './types';

export function normalizeTagList(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().replace(/^#/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function mergeFolderTags(
  existingTags: string[],
  folderIds: string[],
  folders: CanvaFolder[]
): string[] {
  if (folderIds.length === 0 || folders.length === 0) return existingTags;
  const folderIdSet = new Set(folderIds);
  const collected: string[] = [];
  for (const folder of folders) {
    if (folderIdSet.has(folder.id) && folder.tags && folder.tags.length > 0) {
      collected.push(...folder.tags);
    }
  }
  if (collected.length === 0) return existingTags;
  return normalizeTagList([...existingTags, ...collected]);
}

export function applyFolderTagsToItem(item: CanvaItem, folders: CanvaFolder[]): CanvaItem {
  const merged = mergeFolderTags(item.tags, item.folderIds, folders);
  if (
    merged.length === item.tags.length &&
    merged.every((t, idx) => t === item.tags[idx])
  ) {
    return item;
  }
  return {
    ...item,
    tags: merged,
  };
}
