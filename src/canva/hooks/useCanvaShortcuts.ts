/**
 * Keyboard shortcuts for Canva 2.0 (macOS-native feel).
 *
 * - ⌘F / Ctrl+F   : Focus search input
 * - Space         : Toggle QuickLook Lightbox on selected item
 * - Escape        : Close Lightbox / modal, or clear selection
 * - 1 / 2 / 3 / 4 : Switch Justified / Masonry / Grid / Explore
 * - ⌘Z / ⇧⌘Z     : Undo / Redo
 * - Backspace     : Delete selected item
 * - ← / →         : Navigate items or Lightbox slides
 */

import { useEffect } from 'react';
import type { CanvaItem, CanvaViewMode } from '../model/types';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useCanvaShortcuts(params: {
  visibleItems: CanvaItem[];
  selectedItemId: string | null;
  hasSelection?: boolean;
  setSelectedItemId: (id: string | null) => void;
  lightboxItemId: string | null;
  setLightboxItemId: (id: string | null) => void;
  onFocusSearch: () => void;
  onSetViewMode: (mode: CanvaViewMode) => void;
  onDeleteItem: (id: string) => void;
  onDeleteSelected?: () => void;
  onSelectAll?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCloseModals: () => void;
}) {
  const {
    visibleItems,
    selectedItemId,
    hasSelection = Boolean(selectedItemId),
    setSelectedItemId,
    lightboxItemId,
    setLightboxItemId,
    onFocusSearch,
    onSetViewMode,
    onDeleteItem,
    onDeleteSelected,
    onSelectAll,
    onUndo,
    onRedo,
    onCloseModals,
  } = params;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'a') {
        if (isTypingTarget(e.target) || lightboxItemId) return;
        if (onSelectAll) {
          e.preventDefault();
          onSelectAll();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onFocusSearch();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }

      if (e.key === 'Escape') {
        if (lightboxItemId) {
          setLightboxItemId(null);
        } else {
          onCloseModals();
          setSelectedItemId(null);
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.code === 'Space') {
        if (lightboxItemId) {
          e.preventDefault();
          setLightboxItemId(null);
        } else if (selectedItemId) {
          e.preventDefault();
          setLightboxItemId(selectedItemId);
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const activeId = lightboxItemId ?? selectedItemId;
        if (!activeId || visibleItems.length === 0) return;
        const idx = visibleItems.findIndex((i) => i.id === activeId);
        if (idx === -1) return;
        e.preventDefault();
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (idx + delta + visibleItems.length) % visibleItems.length;
        const nextId = visibleItems[nextIdx].id;
        setSelectedItemId(nextId);
        if (lightboxItemId) setLightboxItemId(nextId);
        return;
      }

      if (!mod && !lightboxItemId) {
        if (e.key === '1') onSetViewMode('justified');
        else if (e.key === '2') onSetViewMode('masonry');
        else if (e.key === '3') onSetViewMode('grid');
        else if (e.key === '4') onSetViewMode('list');
        else if (e.key === '5') onSetViewMode('explore');
        else if ((e.key === 'Backspace' || e.key === 'Delete') && hasSelection) {
          e.preventDefault();
          if (onDeleteSelected) {
            onDeleteSelected();
          } else if (selectedItemId) {
            onDeleteItem(selectedItemId);
          }
          setSelectedItemId(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    visibleItems,
    selectedItemId,
    hasSelection,
    setSelectedItemId,
    lightboxItemId,
    setLightboxItemId,
    onFocusSearch,
    onSetViewMode,
    onDeleteItem,
    onDeleteSelected,
    onSelectAll,
    onUndo,
    onRedo,
    onCloseModals,
  ]);
}
