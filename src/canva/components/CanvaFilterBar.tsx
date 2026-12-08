/**
 * CanvaFilterBar — Sooty-style interactive filter pill strip:
 * Color (with live Color Matrix Popover), Type, Tags, Shape, Rating, Format, and File Size.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  FileImage,
  HardDrive,
  Palette,
  RectangleHorizontal,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { cn } from '@grove/ui';
import type {
  CanvaFilterState,
  CanvaItemKind,
  CanvaShapeFilter,
  CanvaSizeFilter,
} from '../model/types';
import { CanvaColorMatrixPopover } from './CanvaColorMatrixPopover';

interface CanvaFilterBarProps {
  filter: CanvaFilterState;
  allTags: { tag: string; count: number }[];
  allFormats: { format: string; count: number }[];
  onChange: (next: CanvaFilterState) => void;
  onClear: () => void;
}

type OpenMenu = 'color' | 'tags' | 'shape' | 'rating' | 'format' | 'size' | null;

const KIND_OPTIONS: { id: CanvaItemKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'typography', label: 'Type' },
  { id: 'link', label: 'Web' },
  { id: 'color', label: 'Palettes' },
  { id: 'note', label: 'Notes' },
];

const SHAPE_OPTIONS: { id: CanvaShapeFilter; label: string }[] = [
  { id: 'all', label: 'Any shape' },
  { id: 'landscape', label: 'Landscape' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'square', label: 'Square' },
];

const SIZE_OPTIONS: { id: CanvaSizeFilter; label: string }[] = [
  { id: 'all', label: 'Any size' },
  { id: 'small', label: 'Small (< 500 KB)' },
  { id: 'medium', label: 'Medium (0.5–2 MB)' },
  { id: 'large', label: 'Large (> 2 MB)' },
];

export function CanvaFilterBar({
  filter,
  allTags,
  allFormats,
  onChange,
  onClear,
}: CanvaFilterBarProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const hasAny =
    filter.kind !== 'all' ||
    Boolean(filter.tag) ||
    Boolean(filter.colorHex) ||
    filter.shape !== 'all' ||
    filter.minRating > 0 ||
    Boolean(filter.format) ||
    filter.sizeRange !== 'all' ||
    Boolean(filter.query.trim());

  const pillClass = (active: boolean) =>
    cn(
      'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition-colors cursor-pointer',
      active
        ? 'border-foreground/30 bg-foreground text-background font-medium'
        : 'border-border/70 bg-foreground/[0.03] text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground'
    );

  return (
    <div
      ref={barRef}
      className="relative z-30 flex flex-wrap items-center gap-1.5 border-b border-border/50 bg-background px-3.5 py-2 text-[11px] select-none"
    >
      {/* Color pill + Matrix Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
          className={pillClass(Boolean(filter.colorHex))}
        >
          {filter.colorHex ? (
            <span
              className="h-3 w-3 rounded-full border border-white/40"
              style={{ backgroundColor: filter.colorHex }}
            />
          ) : (
            <Palette className="h-3 w-3" />
          )}
          <span>Color</span>
          {filter.colorHex ? (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange({ ...filter, colorHex: null });
              }}
              className="ml-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-2.5 w-2.5" />
            </span>
          ) : null}
        </button>

        {openMenu === 'color' ? (
          <div className="absolute left-0 top-9 z-50">
            <CanvaColorMatrixPopover
              value={filter.colorHex}
              onChange={(colorHex) => onChange({ ...filter, colorHex })}
              onClose={() => setOpenMenu(null)}
            />
          </div>
        ) : null}
      </div>

      {/* Tags pill */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'tags' ? null : 'tags')}
          className={pillClass(Boolean(filter.tag))}
        >
          <Tag className="h-3 w-3" />
          <span>{filter.tag ? `#${filter.tag}` : 'Tags'}</span>
          {filter.tag ? (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange({ ...filter, tag: null });
              }}
              className="ml-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-2.5 w-2.5" />
            </span>
          ) : null}
        </button>

        {openMenu === 'tags' ? (
          <div className="absolute left-0 top-9 z-50 max-h-56 w-52 overflow-y-auto rounded-xl border border-border bg-card/95 p-1.5 shadow-xl backdrop-blur-xl">
            {allTags.length === 0 ? (
              <div className="px-2 py-2 text-center text-[11px] text-muted-foreground">
                No tags yet
              </div>
            ) : (
              allTags.map(({ tag, count }) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onChange({ ...filter, tag: filter.tag === tag ? null : tag });
                    setOpenMenu(null);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] cursor-pointer',
                    filter.tag === tag
                      ? 'bg-foreground text-background font-medium'
                      : 'text-foreground hover:bg-foreground/8'
                  )}
                >
                  <span className="truncate">#{tag}</span>
                  <span className="font-mono text-[10px] opacity-60">{count}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      {/* Shape pill */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'shape' ? null : 'shape')}
          className={pillClass(filter.shape !== 'all')}
        >
          <RectangleHorizontal className="h-3 w-3" />
          <span className="capitalize">
            {filter.shape === 'all' ? 'Shape' : filter.shape}
          </span>
        </button>

        {openMenu === 'shape' ? (
          <div className="absolute left-0 top-9 z-50 w-36 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
            {SHAPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ ...filter, shape: opt.id });
                  setOpenMenu(null);
                }}
                className={cn(
                  'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[11px] cursor-pointer',
                  filter.shape === opt.id
                    ? 'bg-foreground text-background font-medium'
                    : 'text-foreground hover:bg-foreground/8'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Rating pill */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'rating' ? null : 'rating')}
          className={pillClass(filter.minRating > 0)}
        >
          <Star className="h-3 w-3" />
          <span>{filter.minRating > 0 ? `${filter.minRating}★+` : 'Rating'}</span>
        </button>

        {openMenu === 'rating' ? (
          <div className="absolute left-0 top-9 z-50 w-36 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
            {[0, 1, 2, 3, 4, 5].map((stars) => (
              <button
                key={stars}
                type="button"
                onClick={() => {
                  onChange({ ...filter, minRating: stars });
                  setOpenMenu(null);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                  filter.minRating === stars
                    ? 'bg-foreground text-background font-medium'
                    : 'text-foreground hover:bg-foreground/8'
                )}
              >
                <span>{stars === 0 ? 'Any rating' : `${stars}+ stars`}</span>
                {stars > 0 ? (
                  <span className="text-[10px] opacity-80">{'★'.repeat(stars)}</span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Format pill */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'format' ? null : 'format')}
          className={pillClass(Boolean(filter.format))}
        >
          <FileImage className="h-3 w-3" />
          <span>{filter.format ?? 'Format'}</span>
        </button>

        {openMenu === 'format' ? (
          <div className="absolute left-0 top-9 z-50 max-h-52 w-40 overflow-y-auto rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
            <button
              type="button"
              onClick={() => {
                onChange({ ...filter, format: null });
                setOpenMenu(null);
              }}
              className={cn(
                'flex w-full items-center rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                !filter.format
                  ? 'bg-foreground text-background font-medium'
                  : 'text-foreground hover:bg-foreground/8'
              )}
            >
              All formats
            </button>
            {allFormats.map(({ format, count }) => (
              <button
                key={format}
                type="button"
                onClick={() => {
                  onChange({ ...filter, format: filter.format === format ? null : format });
                  setOpenMenu(null);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer',
                  filter.format === format
                    ? 'bg-foreground text-background font-medium'
                    : 'text-foreground hover:bg-foreground/8'
                )}
              >
                <span className="font-mono">{format}</span>
                <span className="font-mono text-[10px] opacity-60">{count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* File size pill */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'size' ? null : 'size')}
          className={pillClass(filter.sizeRange !== 'all')}
        >
          <HardDrive className="h-3 w-3" />
          <span className="capitalize">
            {filter.sizeRange === 'all' ? 'File size' : filter.sizeRange}
          </span>
        </button>

        {openMenu === 'size' ? (
          <div className="absolute left-0 top-9 z-50 w-44 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-xl">
            {SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({ ...filter, sizeRange: opt.id });
                  setOpenMenu(null);
                }}
                className={cn(
                  'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[11px] cursor-pointer',
                  filter.sizeRange === opt.id
                    ? 'bg-foreground text-background font-medium'
                    : 'text-foreground hover:bg-foreground/8'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Compact Type segmented strip */}
      <div className="ml-1 hidden items-center gap-0.5 rounded-full bg-foreground/[0.04] p-0.5 md:flex">
        {KIND_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange({ ...filter, kind: opt.id })}
            className={cn(
              'rounded-full px-2 py-0.5 text-[10px] transition-colors cursor-pointer',
              filter.kind === opt.id
                ? 'bg-foreground text-background font-medium'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {hasAny ? (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto flex h-7 items-center gap-1 rounded-full px-2.5 text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <X className="h-3 w-3" />
          <span>Reset</span>
        </button>
      ) : null}
    </div>
  );
}
