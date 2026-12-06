/**
 * Canva 2.0 AI tools — allows Grove's embedded "Canva" agent to inspect,
 * search, create, tag, organize, and arrange items in the visual reference library
 * and spatial moodboards.
 */

import { serializeItem } from './serializers';
import { createStarterLibrary } from '../model/defaults';
import { matchesSearchQuery } from '../model/filters';
import type {
  CanvaItem,
  CanvaItemKind,
  CanvaLibraryState,
} from '../model/types';
import type { ToolDef } from "../../types";

export interface CanvaToolEvent {
  type:
    | 'canva_list_items'
    | 'canva_read_item'
    | 'canva_create_item'
    | 'canva_update_item'
    | 'canva_delete_item'
    | 'canva_manage_folder'
    | 'canva_manage_board';
  payload?: Record<string, unknown>;
  result?: unknown;
}

let snapshotProvider: (() => CanvaLibraryState | null) | null = null;

export function setCanvaSnapshotProvider(fn: (() => CanvaLibraryState | null) | null) {
  snapshotProvider = fn;
}

function getSnapshot(): CanvaLibraryState {
  return snapshotProvider?.() ?? createStarterLibrary();
}

export function emitCanvaTool(event: CanvaToolEvent) {
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('canva:tool-applied', { detail: event }));
  }
}

const CREATABLE_KINDS: CanvaItemKind[] = ['note', 'typography', 'link', 'color', 'image'];

export const canvaTools: ToolDef[] = [
  {
    name: 'canva_list_items',
    category: 'core',
    promptLine:
      'canva_list_items {"query"?, "folderId"?, "tag"?, "kind"?, "aiPending"?} — list visual references, folders, and boards matching optional filters.',
    execute: async (args) => {
      const snap = getSnapshot();
      let items = snap.items;
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      const folderId = typeof args.folderId === 'string' ? args.folderId.trim() : '';
      const tag = typeof args.tag === 'string' ? args.tag.trim().toLowerCase() : '';
      const kind = typeof args.kind === 'string' ? args.kind.trim() : '';
      const aiPending = args.aiPending === true;

      if (folderId) items = items.filter((i) => i.folderIds.includes(folderId));
      if (tag) items = items.filter((i) => i.tags.some((t) => t.toLowerCase() === tag));
      if (kind) items = items.filter((i) => i.kind === kind);
      if (aiPending) items = items.filter((i) => i.ai?.status === 'pending');
      if (query) items = items.filter((i) => matchesSearchQuery(i, query));

      const result = {
        total: items.length,
        folders: snap.folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId })),
        boards: snap.boards.map((b) => ({ id: b.id, name: b.name, cards: b.placements.length })),
        items: items.slice(0, 60).map((i) => serializeItem(i, false)),
      };
      emitCanvaTool({ type: 'canva_list_items', result });
      return JSON.stringify(result);
    },
  },
  {
    name: 'canva_read_item',
    category: 'core',
    promptLine: 'canva_read_item {"id": "..."} — read full metadata, palette, notes, and AI suggestions for one reference.',
    execute: async (args) => {
      const id = String(args.id ?? '').trim();
      if (!id) return 'canva_read_item requires an "id" argument.';
      const item = getSnapshot().items.find((i) => i.id === id);
      if (!item) return `No Canva reference with id "${id}".`;
      const serialized = serializeItem(item, true);
      emitCanvaTool({ type: 'canva_read_item', result: serialized });
      return JSON.stringify(serialized);
    },
  },
  {
    name: 'canva_create_item',
    category: 'core',
    promptLine:
      'canva_create_item {"kind": "note"|"typography"|"link"|"color", "title": "...", "notes"?, "url"?, "tags"?, "folderIds"?, "dominantColor"?, "palette"?, "fontFamily"?, "sampleText"?} — add a reference card to Canva.',
    execute: async (args) => {
      const kind = String(args.kind ?? 'note').trim() as CanvaItemKind;
      if (!CREATABLE_KINDS.includes(kind)) {
        return `Unsupported kind "${kind}". Supported kinds: ${CREATABLE_KINDS.join(', ')}.`;
      }
      const title = String(args.title ?? '').trim() || 'Untitled Reference';
      const now = Date.now();
      const palette = Array.isArray(args.palette)
        ? args.palette.map(String).filter((s) => s.startsWith('#'))
        : [];
      const dominantColor =
        typeof args.dominantColor === 'string' && args.dominantColor.startsWith('#')
          ? args.dominantColor
          : palette[0] ?? '#18181b';

      const item: CanvaItem = {
        id: `item_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        title,
        notes: typeof args.notes === 'string' ? args.notes : undefined,
        url: typeof args.url === 'string' ? args.url : undefined,
        fontFamily: typeof args.fontFamily === 'string' ? args.fontFamily : undefined,
        sampleText: typeof args.sampleText === 'string' ? args.sampleText : undefined,
        width: kind === 'typography' ? 440 : 520,
        height: kind === 'typography' ? 440 : 360,
        dominantColor,
        palette: palette.length > 0 ? palette : [dominantColor, '#71717a', '#fafafa'],
        tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        folderIds: Array.isArray(args.folderIds) ? args.folderIds.map(String) : [],
        favorite: Boolean(args.favorite),
        createdAt: now,
        updatedAt: now,
      };
      emitCanvaTool({ type: 'canva_create_item', payload: { item } });
      return JSON.stringify({ created: serializeItem(item, true) });
    },
  },
  {
    name: 'canva_update_item',
    category: 'core',
    promptLine:
      'canva_update_item {"id": "...", "patch": {"title"?, "notes"?, "tags"?, "folderIds"?, "favorite"?, "aiSuggestions"?}} — update an existing reference card.',
    execute: async (args) => {
      const id = String(args.id ?? '').trim();
      const patch =
        args.patch && typeof args.patch === 'object' ? (args.patch as Record<string, unknown>) : {};
      if (!id) return 'canva_update_item requires an "id" argument.';
      if (Object.keys(patch).length === 0) return 'canva_update_item requires a non-empty "patch" object.';
      emitCanvaTool({ type: 'canva_update_item', payload: { id, patch } });
      return JSON.stringify({ updated: id, patch });
    },
  },
  {
    name: 'canva_delete_item',
    category: 'core',
    promptLine: 'canva_delete_item {"id": "..."} — delete a reference card from the library.',
    execute: async (args) => {
      const id = String(args.id ?? '').trim();
      if (!id) return 'canva_delete_item requires an "id" argument.';
      emitCanvaTool({ type: 'canva_delete_item', payload: { id } });
      return JSON.stringify({ deleted: id });
    },
  },
  {
    name: 'canva_manage_folder',
    category: 'core',
    promptLine:
      'canva_manage_folder {"action": "create"|"delete", "name"?, "id"?, "parentId"?} — create or delete a folder.',
    execute: async (args) => {
      const action = String(args.action ?? '').trim();
      if (action !== 'create' && action !== 'delete') {
        return 'canva_manage_folder requires action "create" or "delete".';
      }
      emitCanvaTool({ type: 'canva_manage_folder', payload: args });
      return JSON.stringify({ ok: true, action, ...args });
    },
  },
  {
    name: 'canva_manage_board',
    category: 'core',
    promptLine:
      'canva_manage_board {"action": "create"|"add_item", "name"?, "boardId"?, "itemId"?, "x"?, "y"?} — create a spatial moodboard or place a reference card on it.',
    execute: async (args) => {
      const action = String(args.action ?? '').trim();
      if (action !== 'create' && action !== 'add_item') {
        return 'canva_manage_board requires action "create" or "add_item".';
      }
      emitCanvaTool({ type: 'canva_manage_board', payload: args });
      return JSON.stringify({ ok: true, action, ...args });
    },
  },
];
