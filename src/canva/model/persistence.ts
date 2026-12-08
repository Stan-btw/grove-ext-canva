/**
 * Persistence bridge for Canva 2.0.
 * Saves atomically to `~/.grove/canva/library.json` via Tauri, falling back to
 * localStorage when running outside Tauri (e.g. unit tests or web preview).
 */

import { convertFileSrc } from '@tauri-apps/api/core';
import type { CanvaItem, CanvaLibraryMeta, CanvaLibraryState } from './types';

const STORAGE_KEY = 'grove:canva:library:v2';

function hasTauriBridge(): boolean {
  return typeof window !== 'undefined' && typeof window.grove?.canva?.loadLibrary === 'function';
}

export function isValidLibraryState(raw: unknown): raw is CanvaLibraryState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<CanvaLibraryState>;
  return (
    candidate.version === 2 &&
    Array.isArray(candidate.items) &&
    Array.isArray(candidate.folders) &&
    Array.isArray(candidate.smartFolders) &&
    Array.isArray(candidate.boards)
  );
}

export function normalizeCanvaLibraryState(raw: unknown): CanvaLibraryState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CanvaLibraryState>;
  if (candidate.version !== 2) return null;
  if (
    !Array.isArray(candidate.items) ||
    !Array.isArray(candidate.folders) ||
    !Array.isArray(candidate.smartFolders) ||
    !Array.isArray(candidate.boards)
  ) {
    return null;
  }
  const libraries: CanvaLibraryMeta[] =
    Array.isArray(candidate.libraries) && candidate.libraries.length > 0
      ? candidate.libraries
      : [{ id: 'lib_default', name: 'Design References' }];
  const activeLibraryId =
    typeof candidate.activeLibraryId === 'string' &&
    libraries.some((l) => l.id === candidate.activeLibraryId)
      ? candidate.activeLibraryId
      : libraries[0].id;
  return {
    version: 2,
    activeLibraryId,
    libraries,
    items: candidate.items,
    folders: candidate.folders,
    smartFolders: candidate.smartFolders,
    boards: candidate.boards,
    viewMode: candidate.viewMode ?? 'justified',
    sortBy: candidate.sortBy ?? 'newest',
    sortDir: candidate.sortDir,
    density: typeof candidate.density === 'number' ? candidate.density : 46,
    gap: typeof candidate.gap === 'number' ? candidate.gap : undefined,
    itemInfo: candidate.itemInfo,
    includeSubfolders:
      typeof candidate.includeSubfolders === 'boolean' ? candidate.includeSubfolders : undefined,
    subfolderDisplay: candidate.subfolderDisplay,
    watchedFolders: Array.isArray(candidate.watchedFolders) ? candidate.watchedFolders : undefined,
    aiPaused: typeof candidate.aiPaused === 'boolean' ? candidate.aiPaused : true,
  };
}

export async function loadCanvaLibrary(): Promise<CanvaLibraryState | null> {
  if (hasTauriBridge()) {
    try {
      const disk = await window.grove.canva.loadLibrary();
      const normalized = normalizeCanvaLibraryState(disk);
      if (normalized) return normalized;
    } catch (err) {
      console.debug('[canva] disk load failed, trying localStorage', err);
    }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeCanvaLibraryState(parsed);
  } catch {
    return null;
  }
}

export async function saveCanvaLibrary(state: CanvaLibraryState): Promise<void> {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in browser preview.
  }
  if (hasTauriBridge()) {
    try {
      await window.grove.canva.saveLibrary(state);
    } catch (err) {
      console.debug('[canva] disk save failed', err);
    }
  }
}

/** Resolve a local filesystem path into a webview-safe URL via Tauri asset protocol. */
export function resolveAssetUrl(path?: string | null): string | null {
  if (!path) return null;
  if (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('asset://')
  ) {
    return path;
  }
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    try {
      return convertFileSrc(path);
    } catch {
      return path;
    }
  }
  return path;
}

/** Pick the fastest displayable source (thumb for grid, full-res for Lightbox). */
export function getItemMediaSrc(item: CanvaItem, preferFullRes = false): string | null {
  if (preferFullRes) {
    return (
      resolveAssetUrl(item.assetPath) ??
      resolveAssetUrl(item.thumbPath) ??
      item.previewDataUrl ??
      null
    );
  }
  return (
    resolveAssetUrl(item.thumbPath) ??
    resolveAssetUrl(item.assetPath) ??
    item.previewDataUrl ??
    null
  );
}
