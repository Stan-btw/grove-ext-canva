/**
 * Canva 2.0 — Visual Reference Library & Spatial Moodboards data model.
 */

export type CanvaItemKind = 'image' | 'link' | 'typography' | 'note' | 'color';

export type CanvaViewMode = 'justified' | 'masonry' | 'grid' | 'list' | 'explore';

export type CanvaSortKey = 'custom' | 'newest' | 'oldest' | 'title' | 'size' | 'hue' | 'rating';

export type CanvaSortDir = 'asc' | 'desc';

export type CanvaShapeFilter = 'all' | 'landscape' | 'portrait' | 'square';

export type CanvaSizeFilter = 'all' | 'small' | 'medium' | 'large';

export type CanvaSubfolderDisplay = 'hide' | 'tiles' | 'compact';

export type CanvaSubtitleMode = 'dimensions' | 'size' | 'format' | 'date';

export interface CanvaItemInfoOptions {
  showTitle: boolean;
  showSubtitle: boolean;
  subtitleMode?: CanvaSubtitleMode;
  showRating: boolean;
  showTags: boolean;
  showColors: boolean;
  showBadges: boolean;
}

export type CanvaSmartSection =
  | 'all'
  | 'uncategorized'
  | 'untagged'
  | 'recent'
  | 'random'
  | 'ai-pending'
  | 'duplicates'
  | 'favorites'
  | 'trash';

export type CanvaNavTarget =
  | { type: 'section'; section: CanvaSmartSection }
  | { type: 'folder'; folderId: string }
  | { type: 'smart-folder'; smartFolderId: string }
  | { type: 'tag-manager' }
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
  /** Optional 0..5 star rating. */
  rating?: number;
  /** Typography specimen fields. */
  fontFamily?: string;
  sampleText?: string;
  /** Optional AI analysis output waiting for confirmation or already confirmed. */
  ai?: CanvaAiSuggestion;
  /** Non-null when soft-deleted into Trash. */
  trashedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CanvaFolder {
  id: string;
  name: string;
  parentId: string | null;
  icon?: string;
  tags?: string[];
  locked?: boolean;
  createdAt: number;
}

export interface CanvaSmartFolderRules {
  matchMode?: 'all' | 'any';
  kinds?: CanvaItemKind[];
  tagsAny?: string[];
  filenamePattern?: string;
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
  shape: CanvaShapeFilter;
  minRating: number;
  format: string | null;
  sizeRange: CanvaSizeFilter;
}

export interface CanvaLibraryMeta {
  id: string;
  name: string;
}

export interface CanvaWatchedFolder {
  id: string;
  path: string;
  name: string;
  folderId?: string;
  enabled: boolean;
  minDimension?: number;
  lastSyncedAt?: number;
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
  sortDir?: CanvaSortDir;
  /** 0..100 slider controlling row height / column density / Explore zoom. */
  density: number;
  /** Gap in px between gallery cards (4..28). */
  gap?: number;
  /** Per-card metadata display options (Sooty-style View Options). */
  itemInfo?: CanvaItemInfoOptions;
  /** Whether selecting a folder also shows items from descendant subfolders. */
  includeSubfolders?: boolean;
  /** How child subfolders are shown in folder views. */
  subfolderDisplay?: CanvaSubfolderDisplay;
  /** OS folders watched & indexed without copying originals. */
  watchedFolders?: CanvaWatchedFolder[];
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
