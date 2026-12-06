/**
 * Pure filtering, smart-folder evaluation, duplicate detection, sorting,
 * and live sidebar count derivation for Canva.
 */

import { hexToHue, isDarkColor, isLightColor, matchesColorFilter } from './colorUtils';
import type {
  CanvaFilterState,
  CanvaFolder,
  CanvaItem,
  CanvaNavTarget,
  CanvaSmartFolder,
  CanvaSortKey,
} from './types';

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** Collect a folder id together with all its nested descendant folder ids. */
export function collectDescendantFolderIds(folders: CanvaFolder[], rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const folder of folders) {
      if (folder.parentId && result.has(folder.parentId) && !result.has(folder.id)) {
        result.add(folder.id);
        expanded = true;
      }
    }
  }
  return result;
}

/** Find all SHA-256 hashes that appear on 2+ items (exact file duplicates). */
export function findDuplicateHashes(items: CanvaItem[]): Set<string> {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!item.sha256) continue;
    counts.set(item.sha256, (counts.get(item.sha256) ?? 0) + 1);
  }
  const dupes = new Set<string>();
  for (const [hash, count] of counts) {
    if (count > 1) dupes.add(hash);
  }
  return dupes;
}

export function matchesSmartFolder(item: CanvaItem, sf: CanvaSmartFolder): boolean {
  const { rules } = sf;
  if (rules.kinds && rules.kinds.length > 0 && !rules.kinds.includes(item.kind)) {
    return false;
  }
  if (rules.favoriteOnly && !item.favorite) {
    return false;
  }
  if (rules.darkOnly && !isDarkColor(item.dominantColor)) {
    return false;
  }
  if (rules.lightOnly && !isLightColor(item.dominantColor)) {
    return false;
  }
  if (rules.tagsAny && rules.tagsAny.length > 0) {
    const lowerTags = new Set(item.tags.map((t) => t.toLowerCase()));
    const hit = rules.tagsAny.some((t) => lowerTags.has(t.toLowerCase()));
    if (!hit) return false;
  }
  if (rules.colorHex) {
    if (
      !matchesColorFilter(
        item.dominantColor,
        item.palette,
        rules.colorHex,
        rules.colorTolerance ?? 140
      )
    ) {
      return false;
    }
  }
  if (rules.query && rules.query.trim().length > 0) {
    if (!matchesSearchQuery(item, rules.query)) return false;
  }
  return true;
}

export function matchesSearchQuery(item: CanvaItem, rawQuery: string): boolean {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [
    item.title,
    item.notes ?? '',
    item.url ?? '',
    item.filename ?? '',
    item.fontFamily ?? '',
    item.sampleText ?? '',
    item.ai?.description ?? '',
    ...item.tags,
    ...(item.ai?.tags ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}

function deterministicShuffle<T>(list: T[], seed: number): T[] {
  const copy = [...list];
  let s = seed | 0 || 1337;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    const j = Math.abs(s) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function filterAndSortItems(params: {
  items: CanvaItem[];
  folders: CanvaFolder[];
  smartFolders: CanvaSmartFolder[];
  nav: CanvaNavTarget;
  filter: CanvaFilterState;
  sortBy: CanvaSortKey;
  randomSeed: number;
  now?: number;
}): CanvaItem[] {
  const { items, folders, smartFolders, nav, filter, sortBy, randomSeed, now = Date.now() } = params;
  const duplicateHashes = findDuplicateHashes(items);

  let list = items;

  if (nav.type === 'section') {
    switch (nav.section) {
      case 'all':
        break;
      case 'uncategorized':
        list = list.filter((i) => i.folderIds.length === 0);
        break;
      case 'untagged':
        list = list.filter((i) => i.tags.length === 0);
        break;
      case 'recent': {
        const cutoff = now - RECENT_WINDOW_MS;
        const recent = list.filter((i) => i.createdAt >= cutoff);
        list = recent.length > 0 ? recent : [...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
        break;
      }
      case 'random':
        list = deterministicShuffle(list, randomSeed);
        break;
      case 'ai-pending':
        list = list.filter((i) => i.ai?.status === 'pending');
        break;
      case 'duplicates':
        list = list.filter((i) => Boolean(i.sha256 && duplicateHashes.has(i.sha256)));
        break;
      case 'favorites':
        list = list.filter((i) => i.favorite);
        break;
    }
  } else if (nav.type === 'folder') {
    const scope = collectDescendantFolderIds(folders, nav.folderId);
    list = list.filter((i) => i.folderIds.some((fid) => scope.has(fid)));
  } else if (nav.type === 'smart-folder') {
    const sf = smartFolders.find((s) => s.id === nav.smartFolderId);
    list = sf ? list.filter((i) => matchesSmartFolder(i, sf)) : [];
  }

  if (filter.kind !== 'all') {
    list = list.filter((i) => i.kind === filter.kind);
  }
  if (filter.tag) {
    const needle = filter.tag.toLowerCase();
    list = list.filter((i) => i.tags.some((t) => t.toLowerCase() === needle));
  }
  if (filter.colorHex) {
    list = list.filter((i) => matchesColorFilter(i.dominantColor, i.palette, filter.colorHex!));
  }
  if (filter.query.trim().length > 0) {
    list = list.filter((i) => matchesSearchQuery(i, filter.query));
  }

  if (nav.type === 'section' && nav.section === 'random') {
    return list;
  }

  const sorted = [...list];
  switch (sortBy) {
    case 'newest':
      sorted.sort((a, b) => b.createdAt - a.createdAt);
      break;
    case 'oldest':
      sorted.sort((a, b) => a.createdAt - b.createdAt);
      break;
    case 'title':
      sorted.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'size':
      sorted.sort((a, b) => (b.fileSize ?? b.width * b.height) - (a.fileSize ?? a.width * a.height));
      break;
    case 'hue':
      sorted.sort((a, b) => hexToHue(a.dominantColor) - hexToHue(b.dominantColor));
      break;
  }
  return sorted;
}

export interface CanvaSidebarCounts {
  all: number;
  uncategorized: number;
  untagged: number;
  aiPending: number;
  duplicates: number;
  favorites: number;
  byFolder: Record<string, number>;
  bySmartFolder: Record<string, number>;
  allTags: { tag: string; count: number }[];
}

export function computeSidebarCounts(
  items: CanvaItem[],
  folders: CanvaFolder[],
  smartFolders: CanvaSmartFolder[]
): CanvaSidebarCounts {
  const dupes = findDuplicateHashes(items);
  const tagMap = new Map<string, number>();

  let uncategorized = 0;
  let untagged = 0;
  let aiPending = 0;
  let duplicates = 0;
  let favorites = 0;

  for (const item of items) {
    if (item.folderIds.length === 0) uncategorized++;
    if (item.tags.length === 0) untagged++;
    if (item.ai?.status === 'pending') aiPending++;
    if (item.sha256 && dupes.has(item.sha256)) duplicates++;
    if (item.favorite) favorites++;
    for (const tag of item.tags) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }

  const byFolder: Record<string, number> = {};
  for (const folder of folders) {
    const scope = collectDescendantFolderIds(folders, folder.id);
    byFolder[folder.id] = items.filter((i) => i.folderIds.some((fid) => scope.has(fid))).length;
  }

  const bySmartFolder: Record<string, number> = {};
  for (const sf of smartFolders) {
    bySmartFolder[sf.id] = items.filter((i) => matchesSmartFolder(i, sf)).length;
  }

  const allTags = [...tagMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  return {
    all: items.length,
    uncategorized,
    untagged,
    aiPending,
    duplicates,
    favorites,
    byFolder,
    bySmartFolder,
    allTags,
  };
}
