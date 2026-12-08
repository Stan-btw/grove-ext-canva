/**
 * Import pipeline for Canva 2.0:
 * - Native macOS file & folder pickers
 * - Native Tauri drag-and-drop & HTML5 file drop
 * - Clipboard paste (Cmd+V for images, URLs, or text notes)
 * - Manual URL, Note, Typography, and Color reference creation
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { getActiveDraggedItemId } from '../model/dragState';
import type { CanvaImportedAssetPayload, CanvaItem, CanvaNavTarget } from '../model/types';

function makeItemId(): string {
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function assetToCanvaItem(
  asset: CanvaImportedAssetPayload,
  folderIds: string[],
  overrides?: Partial<CanvaItem>
): CanvaItem {
  const now = Date.now();
  const title = asset.filename.replace(/\.[^.]+$/, '') || asset.filename;
  return {
    id: makeItemId(),
    kind: 'image',
    title,
    assetPath: asset.assetPath,
    thumbPath: asset.thumbPath ?? undefined,
    filename: asset.filename,
    ext: asset.ext,
    mimeType: asset.mimeType,
    fileSize: asset.fileSize,
    width: asset.width ?? 640,
    height: asset.height ?? 480,
    sha256: asset.sha256,
    dominantColor: asset.dominantColor ?? '#27272a',
    palette: asset.palette.length > 0 ? asset.palette : ['#27272a'],
    tags: [],
    folderIds,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(file);
  });
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useCanvaImport(params: {
  nav: CanvaNavTarget;
  addItems: (items: CanvaItem[]) => void;
  createFolder: (name: string, parentId?: string | null) => { id: string };
}) {
  const { nav, addItems, createFolder } = params;
  const [draggingOver, setDraggingOver] = useState(false);
  const [importingStatus, setImportingStatus] = useState<string | null>(null);

  const activeFolderIds = useCallback(
    () => (nav.type === 'folder' ? [nav.folderId] : []),
    [nav]
  );

  const importLocalPaths = useCallback(
    async (
      paths: string[],
      targetFolderId?: string,
      tagsByPath?: Record<string, string[]>
    ) => {
      if (paths.length === 0 || !window.grove?.canva?.importFile) return;
      setImportingStatus(`Importing ${paths.length} file${paths.length > 1 ? 's' : ''}…`);
      const folderIds = targetFolderId ? [targetFolderId] : activeFolderIds();
      const created: CanvaItem[] = [];
      for (const path of paths) {
        try {
          const asset = await window.grove.canva.importFile(path);
          const extraTags = tagsByPath?.[path];
          created.push(
            assetToCanvaItem(
              asset,
              folderIds,
              extraTags && extraTags.length > 0 ? { tags: extraTags } : undefined
            )
          );
        } catch (err) {
          console.debug('[canva] failed to import path', path, err);
        }
      }
      if (created.length > 0) addItems(created);
      setImportingStatus(null);
    },
    [activeFolderIds, addItems]
  );

  // Import paths handed off from Grove Files via URL param (`?importPaths=...`) on mount
  const initialImportHandledRef = useRef(false);
  useEffect(() => {
    if (initialImportHandledRef.current || typeof window === 'undefined') return;
    const raw = new URLSearchParams(window.location.search).get('importPaths');
    if (!raw) return;
    initialImportHandledRef.current = true;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        void importLocalPaths(parsed.filter((p): p is string => typeof p === 'string'));
      }
    } catch {
      void importLocalPaths([raw]);
    }
  }, [importLocalPaths]);

  // Live import event when Canva is already open and another extension sends image paths
  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    let active = true;
    let unlisten: (() => void) | null = null;
    listen<{ paths?: string[]; tagsByPath?: Record<string, string[]> }>(
      'grove://canva-import-paths',
      ({ payload }) => {
        if (!active || !Array.isArray(payload?.paths) || payload.paths.length === 0) return;
        void importLocalPaths(payload.paths, undefined, payload.tagsByPath);
      }
    )
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, [importLocalPaths]);

  const pickAndImportFiles = useCallback(async () => {
    const paths = await window.grove?.canva?.pickFiles?.();
    if (paths && paths.length > 0) {
      await importLocalPaths(paths);
    }
  }, [importLocalPaths]);

  const pickAndImportFolder = useCallback(async () => {
    const paths = await window.grove?.canva?.pickFolder?.();
    if (!paths || paths.length === 0) return;
    // Derive parent folder name from the first imported path
    const parts = paths[0].split(/[\\/]/).filter(Boolean);
    const folderName = parts.length >= 2 ? parts[parts.length - 2] : 'Imported Folder';
    const folder = createFolder(folderName, null);
    await importLocalPaths(paths, folder.id);
  }, [createFolder, importLocalPaths]);

  const importUrlReference = useCallback(
    async (rawUrl: string) => {
      const url = rawUrl.trim();
      if (!url) return;
      const folderIds = activeFolderIds();
      setImportingStatus('Fetching URL…');
      try {
        if (window.grove?.canva?.importUrl) {
          const res = await window.grove.canva.importUrl(url);
          if (res.asset) {
            const item = assetToCanvaItem(res.asset, folderIds, {
              kind: res.kind === 'image' ? 'image' : 'link',
              title: res.title || res.asset.filename,
              url: res.url,
              notes: res.description ?? undefined,
            });
            addItems([item]);
            setImportingStatus(null);
            return;
          }
          const now = Date.now();
          addItems([
            {
              id: makeItemId(),
              kind: 'link',
              title: res.title || url,
              url: res.url,
              notes: res.description ?? undefined,
              width: 560,
              height: 360,
              dominantColor: '#18181b',
              palette: ['#18181b', '#52525b', '#fafafa'],
              tags: ['web-clip'],
              folderIds,
              favorite: false,
              createdAt: now,
              updatedAt: now,
            },
          ]);
        } else {
          const now = Date.now();
          addItems([
            {
              id: makeItemId(),
              kind: 'link',
              title: url.replace(/^https?:\/\//, ''),
              url,
              width: 560,
              height: 360,
              dominantColor: '#18181b',
              palette: ['#18181b', '#52525b', '#fafafa'],
              tags: ['web-clip'],
              folderIds,
              favorite: false,
              createdAt: now,
              updatedAt: now,
            },
          ]);
        }
      } catch (err) {
        console.debug('[canva] url import failed', err);
      } finally {
        setImportingStatus(null);
      }
    },
    [activeFolderIds, addItems]
  );

  const importBrowserFiles = useCallback(
    async (files: FileList | File[]) => {
      const arr = Array.from(files);
      if (arr.length === 0) return;
      const folderIds = activeFolderIds();
      setImportingStatus(`Importing ${arr.length} file${arr.length > 1 ? 's' : ''}…`);
      const created: CanvaItem[] = [];
      for (const file of arr) {
        try {
          const dataUrl = await readFileAsBase64(file);
          if (window.grove?.canva?.importBytes) {
            const asset = await window.grove.canva.importBytes(
              dataUrl,
              file.name || 'pasted.png',
              file.type || undefined
            );
            created.push(assetToCanvaItem(asset, folderIds));
          } else {
            const now = Date.now();
            created.push({
              id: makeItemId(),
              kind: 'image',
              title: file.name.replace(/\.[^.]+$/, '') || 'Pasted image',
              previewDataUrl: dataUrl,
              filename: file.name,
              mimeType: file.type,
              fileSize: file.size,
              width: 640,
              height: 480,
              dominantColor: '#27272a',
              palette: ['#27272a'],
              tags: [],
              folderIds,
              favorite: false,
              createdAt: now,
              updatedAt: now,
            });
          }
        } catch (err) {
          console.debug('[canva] browser file import error', err);
        }
      }
      if (created.length > 0) addItems(created);
      setImportingStatus(null);
    },
    [activeFolderIds, addItems]
  );

  // Import URL handed off from Grove Browser (`?importUrl=` or live event `grove://canva-import-url`)
  const initialUrlHandledRef = useRef(false);
  useEffect(() => {
    if (initialUrlHandledRef.current || typeof window === 'undefined') return;
    const rawUrl = new URLSearchParams(window.location.search).get('importUrl');
    if (!rawUrl) return;
    initialUrlHandledRef.current = true;
    void importUrlReference(rawUrl);
  }, [importUrlReference]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    let active = true;
    let unlisten: (() => void) | null = null;
    listen<{ url?: string }>('grove://canva-import-url', ({ payload }) => {
      if (!active || !payload?.url) return;
      void importUrlReference(payload.url);
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }, [importUrlReference]);

  // Native Tauri OS drag & drop listener
  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    let unlisten: (() => void) | null = null;
    try {
      getCurrentWebview()
        .onDragDropEvent((event) => {
          if (getActiveDraggedItemId()) {
            setDraggingOver(false);
            return;
          }
          if (event.payload.type === 'enter') {
            const paths = (event.payload as { paths?: string[] }).paths;
            if (Array.isArray(paths) && paths.length === 0) return;
            setDraggingOver(true);
          } else if (event.payload.type === 'over') {
            setDraggingOver((prev) => prev);
          } else if (event.payload.type === 'leave') {
            setDraggingOver(false);
          } else if (event.payload.type === 'drop') {
            setDraggingOver(false);
            if (event.payload.paths.length > 0) {
              void importLocalPaths(event.payload.paths);
            }
          }
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {});
    } catch {
      // Ignore outside Tauri runtime.
    }
    return () => {
      if (unlisten) unlisten();
    };
  }, [importLocalPaths]);

  // Global Cmd+V paste support (images, URLs, or quick notes)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditableElement(e.target)) return;
      const dt = e.clipboardData;
      if (!dt) return;
      const files = Array.from(dt.files);
      if (files.length > 0) {
        e.preventDefault();
        void importBrowserFiles(files);
        return;
      }
      const text = dt.getData('text/plain')?.trim();
      if (!text) return;
      if (/^https?:\/\/\S+$/i.test(text)) {
        e.preventDefault();
        void importUrlReference(text);
      } else if (text.length >= 3) {
        e.preventDefault();
        const now = Date.now();
        addItems([
          {
            id: makeItemId(),
            kind: 'note',
            title: text.split('\n')[0].slice(0, 60) || 'Clipped Note',
            notes: text,
            width: 460,
            height: 340,
            dominantColor: '#18181b',
            palette: ['#18181b', '#52525b', '#fafafa'],
            tags: [],
            folderIds: activeFolderIds(),
            favorite: false,
            createdAt: now,
            updatedAt: now,
          },
        ]);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeFolderIds, addItems, importBrowserFiles, importUrlReference]);

  return {
    draggingOver,
    setDraggingOver,
    importingStatus,
    pickAndImportFiles,
    pickAndImportFolder,
    importUrlReference,
    importBrowserFiles,
  };
}
