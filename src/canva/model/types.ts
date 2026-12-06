/**
 * Canva 2.0 — Visual Reference Library & Spatial Moodboards data model.
 */

export type CanvaItemKind = 'image' | 'link' | 'typography' | 'note' | 'color';

export type CanvaViewMode = 'justified' | 'masonry' | 'grid' | 'explore';

export type CanvaSortKey = 'newest' | 'oldest' | 'title' | 'size' | 'hue';

export type CanvaSmartSection =
  | 'all'
  | 'uncategorized'
  | 'untagged'
  | 'recent'
  | 'random'
  | 'ai-pending'
  | 'duplicates'
  | 'favorites';

export type CanvaNavTarget =
  | { type: 'section'; section: CanvaSmartSection }
  | { type: 'folder'; folderId: string }
  | { type: 'smart-folder'; smartFolderId: string }
  | { type: 'all-boards' }
  | { type: 'board'; boardId: string };

export interface CanvaAiSuggestion {
  tags: string[];
  description?: string;
  folderId?: string;
  analyzedBy?: string;
  analyzedAt: number;
  status: 'pending' | 'accepted' | 'dismissed';
}

export interface CanvaItem {
  id: string;
  kind: CanvaItemKind;
  title: string;
  notes?: string;
  url?: string;
  /** Local full-res file path under ~/.grove/canva/assets/ (or data URL for starter/inline visuals). */
  assetPath?: string;
  /** Fast 480px JPEG thumbnail path under ~/.grove/canva/thumbs/. */
  thumbPath?: string;
  /** Inline SVG or data URI preview for zero-network starter / generated cards. */
  previewDataUrl?: string;
  filename?: string;
  ext?: string;
  mimeType?: string;
  fileSize?: number;
  width: number;
  height: number;
  sha256?: string;
  /** Primary hex color used for progressive LOD placeholder tiles in Explore & Grids. */
  dominantColor: string;
  palette: string[];
  tags: string[];
  folderIds: string[];
  favorite: boolean;
  /** Typography specimen fields. */
  fontFamily?: string;
  sampleText?: string;
  /** Optional AI analysis output waiting for confirmation or already confirmed. */
  ai?: CanvaAiSuggestion;
  createdAt: number;
  updatedAt: number;
}

export interface CanvaFolder {
  id: string;
  name: string;
  parentId: string | null;
  icon?: string;
  createdAt: number;
}

export interface CanvaSmartFolderRules {
  kinds?: CanvaItemKind[];
  tagsAny?: string[];
  query?: string;
  darkOnly?: boolean;
  lightOnly?: boolean;
  favoriteOnly?: boolean;
  colorHex?: string;
  colorTolerance?: number;
}

export interface CanvaSmartFolder {
  id: string;
  name: string;
  rules: CanvaSmartFolderRules;
  createdAt: number;
}

export interface CanvaBoardPlacement {
  id: string;
  /** References a library item, or undefined for an inline board sticky/frame. */
  itemId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  /** Optional inline note when placement is a board-only sticky card. */
  stickyTitle?: string;
  stickyBody?: string;
  stickyColor?: string;
}

export interface CanvaBoard {
  id: string;
  name: string;
  placements: CanvaBoardPlacement[];
  viewport?: { x: number; y: number; zoom: number };
  createdAt: number;
  updatedAt: number;
}

export interface CanvaFilterState {
  query: string;
  kind: CanvaItemKind | 'all';
  tag: string | null;
  colorHex: string | null;
}

export interface CanvaLibraryMeta {
  id: string;
  name: string;
}

export interface CanvaLibraryState {
  version: 2;
  activeLibraryId: string;
  libraries: CanvaLibraryMeta[];
  items: CanvaItem[];
  folders: CanvaFolder[];
  smartFolders: CanvaSmartFolder[];
  boards: CanvaBoard[];
  viewMode: CanvaViewMode;
  sortBy: CanvaSortKey;
  /** 0..100 slider controlling row height / column density / Explore zoom. */
  density: number;
  aiPaused: boolean;
}

export interface CanvaImportedAssetPayload {
  id: string;
  assetPath: string;
  thumbPath?: string | null;
  filename: string;
  ext: string;
  mimeType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  sha256: string;
  dominantColor?: string | null;
  palette: string[];
}
