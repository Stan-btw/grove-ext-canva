export interface ToolDef {
  name: string;
  category?: string;
  promptLine: string;
  parameters?: Record<string, unknown>;
  execute: (args: Record<string, unknown>, ctx?: unknown) => Promise<string> | string;
}

export interface GroveAgent {
  id: string;
  name: string;
  systemPrompt?: string;
  [key: string]: unknown;
}

export interface GroveSettings {
  theme?: 'light' | 'dark' | 'auto' | string;
  accentColor?: string;
  [key: string]: unknown;
}

export interface BrowserActionContext {
  url: string;
  title?: string;
  notify: (msg: string) => void;
  [key: string]: unknown;
}

export interface BrowserAction {
  id: string;
  label: string;
  [key: string]: unknown;
}

export interface FileContextActionEntry {
  path: string;
  name: string;
  isDirectory?: boolean;
  kind?: string;
  tags?: { name: string }[];
  [key: string]: unknown;
}

export interface FileContextActionContext {
  entries: FileContextActionEntry[];
  entry?: FileContextActionEntry;
  notify: (msg: string) => void;
  [key: string]: unknown;
}

export type FileContextAction = Record<string, unknown>;
export type GroveExtension = Record<string, unknown>;
