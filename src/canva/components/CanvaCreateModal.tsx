/**
 * CanvaCreateModal — unified lightweight dialog for adding URL clips, notes,
 * typography specimens, color palettes, folders, smart folders, and boards.
 */

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { CanvaItemKind, CanvaSmartFolderRules } from '../model/types';

export type CanvaModalSpec =
  | { type: 'url' }
  | { type: 'note' }
  | { type: 'typography' }
  | { type: 'color' }
  | { type: 'folder'; parentId: string | null }
  | { type: 'smart-folder' }
  | { type: 'board' };

interface CanvaCreateModalProps {
  spec: CanvaModalSpec;
  onClose: () => void;
  onSubmitUrl: (url: string) => void;
  onSubmitNote: (title: string, notes: string) => void;
  onSubmitTypography: (title: string, fontFamily: string, sampleText: string, dark: boolean) => void;
  onSubmitColor: (title: string, palette: string[]) => void;
  onSubmitFolder: (name: string, parentId: string | null) => void;
  onSubmitSmartFolder: (name: string, rules: CanvaSmartFolderRules) => void;
  onSubmitBoard: (name: string) => void;
}

export function CanvaCreateModal({
  spec,
  onClose,
  onSubmitUrl,
  onSubmitNote,
  onSubmitTypography,
  onSubmitColor,
  onSubmitFolder,
  onSubmitSmartFolder,
  onSubmitBoard,
}: CanvaCreateModalProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [fontFamily, setFontFamily] = useState('Inter, -apple-system, sans-serif');
  const [sampleText, setSampleText] = useState('Aa');
  const [darkBg, setDarkBg] = useState(true);
  const [paletteText, setPaletteText] = useState('#09090b, #27272a, #71717a, #e4e4e7, #fafafa');
  const [sfKind, setSfKind] = useState<CanvaItemKind | 'all'>('all');
  const [sfTag, setSfTag] = useState('');
  const [sfDarkOnly, setSfDarkOnly] = useState(false);

  const heading: Record<CanvaModalSpec['type'], string> = {
    url: 'Add URL / Web Clip',
    note: 'New Reference Note',
    typography: 'New Typography Specimen',
    color: 'New Color Palette',
    folder: spec.type === 'folder' && spec.parentId ? 'New Subfolder' : 'New Folder',
    'smart-folder': 'New Smart Folder',
    board: 'New Spatial Moodboard',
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
      onSubmitFolder(title.trim(), spec.parentId);
    } else if (spec.type === 'smart-folder') {
      if (!title.trim()) return;
      const rules: CanvaSmartFolderRules = {};
      if (sfKind !== 'all') rules.kinds = [sfKind];
      if (sfTag.trim()) rules.tagsAny = [sfTag.trim().replace(/^#/, '')];
      if (sfDarkOnly) rules.darkOnly = true;
      onSubmitSmartFolder(title.trim(), rules);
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
              : spec.type === 'folder'
                ? 'Folder name'
                : spec.type === 'board'
                  ? 'Board name'
                  : 'Title'
          }
          className="h-8 w-full rounded-md bg-foreground/[0.06] px-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
        />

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

        {spec.type === 'smart-folder' ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-14 text-[11px] text-muted-foreground">Type</span>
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
              <span className="w-14 text-[11px] text-muted-foreground">Tag</span>
              <input
                type="text"
                value={sfTag}
                onChange={(e) => setSfTag(e.target.value)}
                placeholder="Optional tag (e.g. mobile)"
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
            Create
          </button>
        </div>
      </form>
    </div>
  );
}
