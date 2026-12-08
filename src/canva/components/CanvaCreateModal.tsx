/**
 * CanvaCreateModal — unified lightweight dialog for adding URL clips, notes,
 * typography specimens, color palettes, folders, smart folders, and boards.
 */

import React, { useState } from 'react';
import { FolderSync, Lock, Plus, Tag, X } from 'lucide-react';
import { normalizeTagList } from '../model/folderTags';
import type {
  CanvaFolder,
  CanvaItem,
  CanvaItemKind,
  CanvaSmartFolder,
  CanvaSmartFolderRules,
} from '../model/types';

export type CanvaModalSpec =
  | { type: 'url' }
  | { type: 'note' }
  | { type: 'typography' }
  | { type: 'color' }
  | { type: 'folder'; parentId: string | null }
  | { type: 'edit-folder'; folder: CanvaFolder; linkedPath?: string | null }
  | { type: 'smart-folder' }
  | { type: 'edit-smart-folder'; smartFolder: CanvaSmartFolder }
  | { type: 'edit-item'; item: CanvaItem }
  | { type: 'board' };

interface CanvaCreateModalProps {
  spec: CanvaModalSpec;
  availableTags?: string[];
  onClose: () => void;
  onSubmitUrl: (url: string) => void;
  onSubmitNote: (title: string, notes: string) => void;
  onSubmitTypography: (title: string, fontFamily: string, sampleText: string, dark: boolean) => void;
  onSubmitColor: (title: string, palette: string[]) => void;
  onSubmitFolder: (
    name: string,
    parentId: string | null,
    linkedPath?: string | null,
    tags?: string[],
    locked?: boolean
  ) => void;
  onSubmitEditFolder?: (
    folderId: string,
    name: string,
    linkedPath?: string | null,
    tags?: string[],
    locked?: boolean
  ) => void;
  onPickFolderPath?: () => Promise<string | null>;
  onSubmitSmartFolder: (name: string, rules: CanvaSmartFolderRules) => void;
  onSubmitEditSmartFolder?: (smartFolderId: string, name: string, rules: CanvaSmartFolderRules) => void;
  onSubmitEditItem?: (itemId: string, patch: { title: string; tags: string[]; notes: string }) => void;
  onSubmitBoard: (name: string) => void;
}

export function CanvaCreateModal({
  spec,
  availableTags = [],
  onClose,
  onSubmitUrl,
  onSubmitNote,
  onSubmitTypography,
  onSubmitColor,
  onSubmitFolder,
  onSubmitEditFolder,
  onPickFolderPath,
  onSubmitSmartFolder,
  onSubmitEditSmartFolder,
  onSubmitEditItem,
  onSubmitBoard,
}: CanvaCreateModalProps) {
  const initialTitle =
    spec.type === 'edit-folder'
      ? spec.folder.name
      : spec.type === 'edit-smart-folder'
        ? spec.smartFolder.name
        : spec.type === 'edit-item'
          ? spec.item.title
          : '';
  const initialBody = spec.type === 'edit-item' ? (spec.item.notes ?? '') : '';
  const initialTags = spec.type === 'edit-item' ? spec.item.tags.join(', ') : '';
  const initialSfRules = spec.type === 'edit-smart-folder' ? spec.smartFolder.rules : undefined;

  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [tagsText, setTagsText] = useState(initialTags);
  const [fontFamily, setFontFamily] = useState('Inter, -apple-system, sans-serif');
  const [sampleText, setSampleText] = useState('Aa');
  const [darkBg, setDarkBg] = useState(true);
  const [paletteText, setPaletteText] = useState('#09090b, #27272a, #71717a, #e4e4e7, #fafafa');
  const [sfKind, setSfKind] = useState<CanvaItemKind | 'all'>(initialSfRules?.kinds?.[0] ?? 'all');
  const [sfTag, setSfTag] = useState(initialSfRules?.tagsAny?.join(', ') ?? '');
  const [sfFilenamePattern, setSfFilenamePattern] = useState(initialSfRules?.filenamePattern ?? '');
  const [sfMatchMode, setSfMatchMode] = useState<'all' | 'any'>(initialSfRules?.matchMode ?? 'any');
  const [sfDarkOnly, setSfDarkOnly] = useState(Boolean(initialSfRules?.darkOnly));
  const [linkedPath, setLinkedPath] = useState<string | null>(
    spec.type === 'edit-folder' ? (spec.linkedPath ?? null) : null
  );
  const [folderTags, setFolderTags] = useState<string[]>(
    spec.type === 'edit-folder' ? (spec.folder.tags ?? []) : []
  );
  const [folderTagDraft, setFolderTagDraft] = useState('');
  const [folderLocked, setFolderLocked] = useState(
    spec.type === 'edit-folder' ? Boolean(spec.folder.locked) : false
  );

  const addFolderTagsFromInput = (raw: string) => {
    const parsed = raw
      .split(/[,;]+/)
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    if (parsed.length === 0) return;
    setFolderTags((prev) => normalizeTagList([...prev, ...parsed]));
    setFolderTagDraft('');
  };

  const toggleFolderTag = (tag: string) => {
    setFolderTags((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      }
      return normalizeTagList([...prev, tag]);
    });
  };

  const handlePickLinkedFolder = async () => {
    if (!onPickFolderPath) return;
    const picked = await onPickFolderPath();
    if (!picked) return;
    setLinkedPath(picked);
    if (!title.trim()) {
      const base = picked.split(/[\\/]/).filter(Boolean).pop();
      if (base) setTitle(base);
    }
  };

  const heading: Record<CanvaModalSpec['type'], string> = {
    url: 'Add URL / Web Clip',
    note: 'New Reference Note',
    typography: 'New Typography Specimen',
    color: 'New Color Palette',
    folder: spec.type === 'folder' && spec.parentId ? 'New Subfolder' : 'New Folder',
    'edit-folder': 'Edit Folder',
    'smart-folder': 'New Smart Folder',
    'edit-smart-folder': 'Edit Smart Folder',
    'edit-item': 'Edit Reference',
    board: 'New Spatial Moodboard',
  };

  const isEditMode =
    spec.type === 'edit-folder' || spec.type === 'edit-smart-folder' || spec.type === 'edit-item';

  const buildSmartFolderRules = (): CanvaSmartFolderRules => {
    const rules: CanvaSmartFolderRules = { matchMode: sfMatchMode };
    if (sfKind !== 'all') rules.kinds = [sfKind];
    if (sfFilenamePattern.trim()) rules.filenamePattern = sfFilenamePattern.trim();
    const parsedTags = sfTag
      .split(/[,;]+/)
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    if (parsedTags.length > 0) rules.tagsAny = parsedTags;
    if (sfDarkOnly) rules.darkOnly = true;
    return rules;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (spec.type === 'url') {
      if (!title.trim()) return;
      onSubmitUrl(title.trim());
    } else if (spec.type === 'note') {
      onSubmitNote(title.trim() || 'Untitled Note', body.trim());
    } else if (spec.type === 'typography') {
      onSubmitTypography(
        title.trim() || fontFamily.split(',')[0],
        fontFamily.trim(),
        sampleText.trim() || 'Aa',
        darkBg
      );
    } else if (spec.type === 'color') {
      const hexes = paletteText
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter((s) => /^#[0-9a-fA-F]{3,6}$/.test(s));
      onSubmitColor(title.trim() || 'Custom Palette', hexes.length ? hexes : ['#18181b', '#fafafa']);
    } else if (spec.type === 'folder') {
      if (!title.trim()) return;
      const finalTags = folderTagDraft.trim()
        ? normalizeTagList([...folderTags, ...folderTagDraft.split(/[,;]+/)])
        : folderTags;
      onSubmitFolder(title.trim(), spec.parentId, linkedPath, finalTags, folderLocked);
    } else if (spec.type === 'edit-folder') {
      if (!title.trim()) return;
      const finalTags = folderTagDraft.trim()
        ? normalizeTagList([...folderTags, ...folderTagDraft.split(/[,;]+/)])
        : folderTags;
      onSubmitEditFolder?.(spec.folder.id, title.trim(), linkedPath, finalTags, folderLocked);
    } else if (spec.type === 'smart-folder') {
      if (!title.trim()) return;
      onSubmitSmartFolder(title.trim(), buildSmartFolderRules());
    } else if (spec.type === 'edit-smart-folder') {
      if (!title.trim()) return;
      onSubmitEditSmartFolder?.(spec.smartFolder.id, title.trim(), buildSmartFolderRules());
    } else if (spec.type === 'edit-item') {
      if (!title.trim()) return;
      const parsedTags = tagsText
        .split(/[,;]+/)
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      onSubmitEditItem?.(spec.item.id, {
        title: title.trim(),
        tags: parsedTags,
        notes: body.trim(),
      });
    } else if (spec.type === 'board') {
      onSubmitBoard(title.trim() || 'Untitled Board');
    }
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border border-border bg-card p-4 text-[12px] shadow-2xl space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-foreground">{heading[spec.type]}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          autoFocus
          type={spec.type === 'url' ? 'url' : 'text'}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            spec.type === 'url'
              ? 'https://…'
              : spec.type === 'folder' || spec.type === 'edit-folder'
                ? 'Folder name'
                : spec.type === 'board'
                  ? 'Board name'
                  : 'Title'
          }
          className="h-8 w-full rounded-md bg-foreground/[0.06] px-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
        />

        {(spec.type === 'folder' || spec.type === 'edit-folder') && onPickFolderPath ? (
          <div className="space-y-1.5 rounded-lg border border-border/60 bg-foreground/[0.03] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/85">
                <FolderSync className="h-3.5 w-3.5 opacity-75" />
                <span>Link OS folder (optional)</span>
              </span>
              {linkedPath ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handlePickLinkedFolder()}
                    className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                  >
                    Change…
                  </button>
                  <button
                    type="button"
                    title="Unlink folder"
                    onClick={() => setLinkedPath(null)}
                    className="flex h-4 w-4 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handlePickLinkedFolder()}
                  className="rounded-md border border-border bg-foreground/[0.05] px-2 py-1 text-[11px] text-foreground hover:bg-foreground/10 cursor-pointer"
                >
                  Choose folder…
                </button>
              )}
            </div>
            {linkedPath ? (
              <div
                title={linkedPath}
                className="truncate rounded bg-foreground/[0.05] px-2 py-1 font-mono text-[10px] text-foreground/80"
              >
                {linkedPath}
              </div>
            ) : (
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Images inside the linked folder stay synced into this Canva folder without copying.
              </p>
            )}
          </div>
        ) : null}

        {spec.type === 'folder' || spec.type === 'edit-folder' ? (
          <div className="space-y-2 rounded-lg border border-border/60 bg-foreground/[0.03] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/85">
              <Tag className="h-3.5 w-3.5 opacity-75" />
              <span>Folder tags (auto-applied to images)</span>
            </div>

            {folderTags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {folderTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-foreground/12 px-2 py-0.5 text-[10px] font-medium text-foreground"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => toggleFolderTag(tag)}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={folderTagDraft}
                onChange={(e) => setFolderTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addFolderTagsFromInput(folderTagDraft);
                  }
                }}
                placeholder="Add tags (e.g. twitter, ui)…"
                className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
              />
              <button
                type="button"
                onClick={() => addFolderTagsFromInput(folderTagDraft)}
                className="flex h-7 items-center gap-1 rounded-md border border-border bg-foreground/[0.05] px-2 text-[11px] text-foreground hover:bg-foreground/10 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>

            {availableTags.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {availableTags.slice(0, 14).map((tag) => {
                  const active = folderTags.some(
                    (t) => t.toLowerCase() === tag.toLowerCase()
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleFolderTag(tag)}
                      className={
                        active
                          ? 'rounded-md bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background cursor-pointer'
                          : 'rounded-md border border-border/70 bg-foreground/[0.03] px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer'
                      }
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <label className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px] text-foreground/85 cursor-pointer">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 opacity-75" />
                <span>Lock with Touch ID / macOS password</span>
              </span>
              <input
                type="checkbox"
                checked={folderLocked}
                onChange={(e) => setFolderLocked(e.target.checked)}
              />
            </label>
          </div>
        ) : null}

        {spec.type === 'edit-item' ? (
          <div className="space-y-2">
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma separated)"
              className="h-8 w-full rounded-md bg-foreground/[0.06] px-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
            />
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Notes…"
              className="w-full resize-none rounded-md bg-foreground/[0.06] p-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
            />
          </div>
        ) : null}

        {spec.type === 'note' ? (
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your reference note…"
            className="w-full resize-none rounded-md bg-foreground/[0.06] p-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
          />
        ) : null}

        {spec.type === 'typography' ? (
          <div className="space-y-2">
            <input
              type="text"
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              placeholder="Font family (e.g. Georgia, serif)"
              className="h-8 w-full rounded-md bg-foreground/[0.06] px-2.5 text-[12px] text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                placeholder="Glyph (Aa)"
                className="h-8 w-24 rounded-md bg-foreground/[0.06] px-2.5 text-[12px] text-foreground focus:outline-none"
              />
              <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={darkBg}
                  onChange={(e) => setDarkBg(e.target.checked)}
                />
                <span>Dark specimen card</span>
              </label>
            </div>
          </div>
        ) : null}

        {spec.type === 'color' ? (
          <div className="space-y-1.5">
            <label className="text-[11px] text-muted-foreground">
              Hex colors (comma separated)
            </label>
            <input
              type="text"
              value={paletteText}
              onChange={(e) => setPaletteText(e.target.value)}
              className="h-8 w-full rounded-md bg-foreground/[0.06] px-2.5 font-mono text-[11px] text-foreground focus:outline-none"
            />
          </div>
        ) : null}

        {spec.type === 'smart-folder' || spec.type === 'edit-smart-folder' ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-16 text-[11px] text-muted-foreground">Match</span>
              <select
                value={sfMatchMode}
                onChange={(e) => setSfMatchMode(e.target.value as 'all' | 'any')}
                className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground"
              >
                <option value="any">Any condition (OR)</option>
                <option value="all">All conditions (AND)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[11px] text-muted-foreground">Name</span>
              <input
                type="text"
                value={sfFilenamePattern}
                onChange={(e) => setSfFilenamePattern(e.target.value)}
                placeholder="Screenshot*, Capture*"
                className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[11px] text-muted-foreground">Type</span>
              <select
                value={sfKind}
                onChange={(e) => setSfKind(e.target.value as CanvaItemKind | 'all')}
                className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground"
              >
                <option value="all">Any type</option>
                <option value="image">Images</option>
                <option value="typography">Typography</option>
                <option value="link">Web Clips</option>
                <option value="color">Palettes</option>
                <option value="note">Notes</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[11px] text-muted-foreground">Tags</span>
              <input
                type="text"
                value={sfTag}
                onChange={(e) => setSfTag(e.target.value)}
                placeholder="screenshot, ui"
                className="h-7 flex-1 rounded-md bg-foreground/[0.06] px-2 text-[11px] text-foreground"
              />
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={sfDarkOnly}
                onChange={(e) => setSfDarkOnly(e.target.checked)}
              />
              <span>Dark-toned references only</span>
            </label>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-[12px] text-muted-foreground hover:bg-foreground/8 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-foreground px-3.5 py-1.5 text-[12px] font-medium text-background hover:opacity-90 cursor-pointer"
          >
            {isEditMode ? 'Save' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  );
}
