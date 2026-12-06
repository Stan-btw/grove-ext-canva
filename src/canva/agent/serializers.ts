/**
 * Compact prompt serializer for the Canva 2.0 Visual Reference Library.
 */

import type { CanvaItem, CanvaLibraryState } from '../model/types';

export function serializeItem(item: CanvaItem, full = false): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: item.id,
    kind: item.kind,
    title: item.title,
    dominantColor: item.dominantColor,
    tags: item.tags,
    folderIds: item.folderIds,
    favorite: item.favorite,
  };
  if (item.ai?.status === 'pending') {
    base.aiPendingTags = item.ai.tags;
  }
  if (full) {
    base.notes = item.notes ?? '';
    base.url = item.url ?? null;
    base.palette = item.palette;
    base.width = item.width;
    base.height = item.height;
    base.fontFamily = item.fontFamily ?? null;
    base.sampleText = item.sampleText ?? null;
    base.ai = item.ai ?? null;
  }
  return base;
}

export function serializeCanvaLibrary(state: CanvaLibraryState, maxChars = 7000): string {
  const payload = {
    library: (state.libraries ?? []).find((l) => l.id === state.activeLibraryId)?.name ?? 'Design References',
    viewMode: state.viewMode,
    counts: {
      items: state.items.length,
      folders: state.folders.length,
      boards: state.boards.length,
      aiPending: state.items.filter((i) => i.ai?.status === 'pending').length,
    },
    folders: state.folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId })),
    boards: state.boards.map((b) => ({
      id: b.id,
      name: b.name,
      cards: b.placements.length,
    })),
    items: state.items.slice(0, 60).map((item) => serializeItem(item, false)),
  };

  let json = JSON.stringify(payload);
  if (json.length > maxChars) {
    json = `${json.slice(0, maxChars - 20)}…(truncated)}`;
  }
  return `<canva_context>\n${json}\n</canva_context>`;
}
