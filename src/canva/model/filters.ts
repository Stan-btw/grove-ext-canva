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
  CanvaSortDir,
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

/**
 * Compute all folder IDs (including nested subfolders) that are currently locked
 * because they or an ancestor have `locked: true` and are not in `unlockedFolderIds`.
 */
export function getLockedFolderIds(
  folders: CanvaFolder[],
  unlockedFolderIds: ReadonlySet<string> = new Set()
): Set<string> {
  const locked = new Set<string>();
  for (const folder of folders) {
    if (folder.locked && !unlockedFolderIds.has(folder.id)) {
      for (const id of collectDescendantFolderIds(folders, folder.id)) {
        if (!unlockedFolderIds.has(id)) {
          locked.add(id);
        }
      }
    }
  }
  return locked;
}

export function isItemHiddenByLock(
  item: Pick<CanvaItem, 'folderIds'>,
  lockedFolderIds?: ReadonlySet<string>
): boolean {
  if (!lockedFolderIds || lockedFolderIds.size === 0) return false;
  return item.folderIds.some((fid) => lockedFolderIds.has(fid));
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

function normalizeForMatch(s: string): string {
  return s.normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'").toLowerCase();
}

export function matchesFilenamePattern(item: CanvaItem, rawPattern: string): boolean {
  const patterns = rawPattern
    .split(/[,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (patterns.length === 0) return false;
  const targets = [item.filename ?? '', item.title ?? '']
    .filter(Boolean)
    .map(normalizeForMatch);
  if (targets.length === 0) return false;

  return patterns.some((rawPat) => {
    const pat = normalizeForMatch(rawPat);
    if (pat.includes('*') || pat.includes('?')) {
      const escaped = pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
      const re = new RegExp(`^${escaped}$`, 'i');
      return targets.some((t) => re.test(t));
    }
    return targets.some((t) => t.includes(pat));
  });
}

export function matchesSmartFolder(item: CanvaItem, sf: CanvaSmartFolder): boolean {
  const { rules } = sf;
  const checks: boolean[] = [];

  if (rules.kinds && rules.kinds.length > 0) {
    checks.push(rules.kinds.includes(item.kind));
  }
  if (rules.favoriteOnly) {
    checks.push(Boolean(item.favorite));
  }
  if (rules.darkOnly) {
    checks.push(isDarkColor(item.dominantColor));
  }
  if (rules.lightOnly) {
    checks.push(isLightColor(item.dominantColor));
  }
  if (rules.tagsAny && rules.tagsAny.length > 0) {
    const lowerTags = new Set(item.tags.map((t) => t.toLowerCase()));
    checks.push(rules.tagsAny.some((t) => lowerTags.has(t.toLowerCase())));
  }
  if (rules.filenamePattern && rules.filenamePattern.trim().length > 0) {
    checks.push(matchesFilenamePattern(item, rules.filenamePattern));
  }
  if (rules.colorHex) {
    checks.push(
      matchesColorFilter(
        item.dominantColor,
        item.palette,
        rules.colorHex,
        rules.colorTolerance ?? 140
      )
    );
  }
  if (rules.query && rules.query.trim().length > 0) {
    checks.push(matchesSearchQuery(item, rules.query));
  }

  if (checks.length === 0) return false;
  return rules.matchMode === 'any' ? checks.some(Boolean) : checks.every(Boolean);
}

/** Route an item directly into every Smart Folder whose entry conditions it satisfies. */
export function applySmartFoldersToItem(
  item: CanvaItem,
  smartFolders: CanvaSmartFolder[]
): CanvaItem {
  if (item.trashedAt || smartFolders.length === 0) return item;
  let added: string[] | null = null;
  for (const sf of smartFolders) {
    if (!item.folderIds.includes(sf.id) && matchesSmartFolder(item, sf)) {
      if (!added) added = [...item.folderIds];
      added.push(sf.id);
    }
  }
  return added ? { ...item, folderIds: added } : item;
}

export function applySmartFoldersToItems(
  items: CanvaItem[],
  smartFolders: CanvaSmartFolder[]
): CanvaItem[] {
  if (smartFolders.length === 0) return items;
  let changed = false;
  const next = items.map((item) => {
    const routed = applySmartFoldersToItem(item, smartFolders);
    if (routed !== item) changed = true;
    return routed;
  });
  return changed ? next : items;
}

export function matchesSearchQuery(item: CanvaItem, rawQuery: string): boolean {
  const tokens = normalizeForMatch(rawQuery)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = normalizeForMatch(
    [
      item.title,
      item.notes ?? '',
      item.url ?? '',
      item.filename ?? '',
      item.fontFamily ?? '',
      item.sampleText ?? '',
      item.ai?.description ?? '',
      ...item.tags,
      ...(item.ai?.tags ?? []),
    ].join(' ')
  );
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

export function getItemFormat(item: CanvaItem): string {
  if (item.ext) return item.ext.replace(/^\./, '').toUpperCase();
  if (item.mimeType) {
    const sub = item.mimeType.split('/')[1];
    if (sub) return sub.replace(/\+.*$/, '').toUpperCase();
  }
  return item.kind.toUpperCase();
}

export function getItemShape(item: CanvaItem): 'landscape' | 'portrait' | 'square' {
  if (!item.width || !item.height) return 'square';
  const ratio = item.width / item.height;
  if (ratio > 1.12) return 'landscape';
  if (ratio < 0.88) return 'portrait';
  return 'square';
}

export function filterAndSortItems(params: {
  items: CanvaItem[];
  folders: CanvaFolder[];
  smartFolders: CanvaSmartFolder[];
  nav: CanvaNavTarget;
  filter: CanvaFilterState;
  sortBy: CanvaSortKey;
  sortDir?: CanvaSortDir;
  includeSubfolders?: boolean;
  lockedFolderIds?: ReadonlySet<string>;
  randomSeed: number;
  now?: number;
}): CanvaItem[] {
  const {
    items,
    folders,
    smartFolders,
    nav,
    filter,
    sortBy,
    sortDir = 'desc',
    includeSubfolders = true,
    lockedFolderIds,
    randomSeed,
    now = Date.now(),
  } = params;
  if (nav.type === 'folder' && lockedFolderIds?.has(nav.folderId)) {
    return [];
  }
  const isTrashView = nav.type === 'section' && nav.section === 'trash';
  const visiblePool = lockedFolderIds?.size
    ? items.filter((i) => !isItemHiddenByLock(i, lockedFolderIds))
    : items;
  const activeItems = visiblePool.filter((i) => !i.trashedAt);
  const duplicateHashes = findDuplicateHashes(activeItems);

  let list = isTrashView ? visiblePool.filter((i) => Boolean(i.trashedAt)) : activeItems;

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
        const recent = list.filter((i) => i.updatedAt >= cutoff || i.createdAt >= cutoff);
        list = recent.length > 0 ? recent : [...list].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 30);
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
      case 'trash':
        break;
    }
  } else if (nav.type === 'folder') {
    const scope = includeSubfolders
      ? collectDescendantFolderIds(folders, nav.folderId)
      : new Set([nav.folderId]);
    list = list.filter((i) => i.folderIds.some((fid) => scope.has(fid)));
  } else if (nav.type === 'smart-folder') {
    const sf = smartFolders.find((s) => s.id === nav.smartFolderId);
    list = sf
      ? list.filter((i) => i.folderIds.includes(sf.id) || matchesSmartFolder(i, sf))
      : [];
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
  if (filter.shape && filter.shape !== 'all') {
    list = list.filter((i) => getItemShape(i) === filter.shape);
  }
  if (filter.minRating > 0) {
    list = list.filter((i) => (i.rating ?? 0) >= filter.minRating);
  }
  if (filter.format) {
    const fmt = filter.format.toUpperCase();
    list = list.filter((i) => getItemFormat(i) === fmt);
  }
  if (filter.sizeRange && filter.sizeRange !== 'all') {
    list = list.filter((i) => {
      const bytes = i.fileSize ?? 0;
      if (filter.sizeRange === 'small') return bytes > 0 ? bytes < 500 * 1024 : i.width * i.height < 300_000;
      if (filter.sizeRange === 'medium') {
        return bytes > 0
          ? bytes >= 500 * 1024 && bytes <= 2 * 1024 * 1024
          : i.width * i.height >= 300_000 && i.width * i.height <= 1_200_000;
      }
      return bytes > 0 ? bytes > 2 * 1024 * 1024 : i.width * i.height > 1_200_000;
    });
  }
  if (filter.query.trim().length > 0) {
    list = list.filter((i) => matchesSearchQuery(i, filter.query));
  }

  if (nav.type === 'section' && nav.section === 'random') {
    return list;
  }

  const dir = sortDir === 'asc' ? 1 : -1;
  const sorted = [...list];
  switch (sortBy) {
    case 'custom':
      return sorted;
    case 'newest':
      sorted.sort((a, b) => (a.createdAt - b.createdAt) * dir);
      break;
    case 'oldest':
      sorted.sort((a, b) => (a.createdAt - b.createdAt) * (sortDir === 'desc' ? 1 : -1));
      break;
    case 'title':
      sorted.sort((a, b) => a.title.localeCompare(b.title) * (sortDir === 'asc' ? 1 : -1));
      break;
    case 'size':
      sorted.sort(
        (a, b) =>
          ((a.fileSize ?? a.width * a.height) - (b.fileSize ?? b.width * b.height)) * dir
      );
      break;
    case 'hue':
      sorted.sort((a, b) => (hexToHue(a.dominantColor) - hexToHue(b.dominantColor)) * (sortDir === 'asc' ? 1 : -1));
      break;
    case 'rating':
      sorted.sort((a, b) => ((a.rating ?? 0) - (b.rating ?? 0)) * dir || b.createdAt - a.createdAt);
      break;
  }
  return sorted;
}

export interface CanvaSidebarCounts {
  all: number;
  uncategorized: number;
  untagged: number;
  recentlyUsed: number;
  aiPending: number;
  duplicates: number;
  favorites: number;
  trash: number;
  byFolder: Record<string, number>;
  bySmartFolder: Record<string, number>;
  allTags: { tag: string; count: number }[];
  allFormats: { format: string; count: number }[];
}

export function computeSidebarCounts(
  items: CanvaItem[],
  folders: CanvaFolder[],
  smartFolders: CanvaSmartFolder[],
  now = Date.now(),
  lockedFolderIds?: ReadonlySet<string>
): CanvaSidebarCounts {
  const visiblePool = lockedFolderIds?.size
    ? items.filter((i) => !isItemHiddenByLock(i, lockedFolderIds))
    : items;
  const activeItems = visiblePool.filter((i) => !i.trashedAt);
  const trash = visiblePool.length - activeItems.length;
  const dupes = findDuplicateHashes(activeItems);
  const tagMap = new Map<string, number>();
  const formatMap = new Map<string, number>();

  let uncategorized = 0;
  let untagged = 0;
  let recentlyUsed = 0;
  let aiPending = 0;
  let duplicates = 0;
  let favorites = 0;
  const recentCutoff = now - RECENT_WINDOW_MS;

  for (const item of activeItems) {
    if (item.folderIds.length === 0) uncategorized++;
    if (item.tags.length === 0) untagged++;
    if (item.updatedAt >= recentCutoff || item.createdAt >= recentCutoff) recentlyUsed++;
    if (item.ai?.status === 'pending') aiPending++;
    if (item.sha256 && dupes.has(item.sha256)) duplicates++;
    if (item.favorite) favorites++;
    for (const tag of item.tags) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
    const fmt = getItemFormat(item);
    formatMap.set(fmt, (formatMap.get(fmt) ?? 0) + 1);
  }

  const byFolder: Record<string, number> = {};
  for (const folder of folders) {
    if (lockedFolderIds?.has(folder.id)) {
      byFolder[folder.id] = 0;
      continue;
    }
    const scope = collectDescendantFolderIds(folders, folder.id);
    byFolder[folder.id] = activeItems.filter((i) =>
      i.folderIds.some((fid) => scope.has(fid))
    ).length;
  }

  const bySmartFolder: Record<string, number> = {};
  for (const sf of smartFolders) {
    bySmartFolder[sf.id] = activeItems.filter(
      (i) => i.folderIds.includes(sf.id) || matchesSmartFolder(i, sf)
    ).length;
  }

  const allTags = [...tagMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  const allFormats = [...formatMap.entries()]
    .map(([format, count]) => ({ format, count }))
    .sort((a, b) => b.count - a.count || a.format.localeCompare(b.format));

  return {
    all: activeItems.length,
    uncategorized,
    untagged,
    recentlyUsed,
    aiPending,
    duplicates,
    favorites,
    trash,
    byFolder,
    bySmartFolder,
    allTags,
    allFormats,
  };
}
