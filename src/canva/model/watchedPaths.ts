/**
 * Pure path-matching helpers for linking OS watched folders to Canva folders.
 */

import type { CanvaWatchedFolder } from './types';

export function normalizeFolderPath(path: string): string {
  const trimmed = path.trim();
  if (trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '');
}

export function isPathInsideFolder(filePath: string, folderPath: string): boolean {
  const normFile = normalizeFolderPath(filePath);
  const normDir = normalizeFolderPath(folderPath);
  if (!normFile || !normDir) return false;
  if (normDir === '/') return normFile.startsWith('/');
  return normFile === normDir || normFile.startsWith(`${normDir}/`);
}

export function resolveFolderIdsForPath(
  filePath: string,
  watchedFolders: CanvaWatchedFolder[]
): string[] {
  const ids = new Set<string>();
  for (const wf of watchedFolders) {
    if (wf.enabled && wf.folderId && isPathInsideFolder(filePath, wf.path)) {
      ids.add(wf.folderId);
    }
  }
  return Array.from(ids);
}
