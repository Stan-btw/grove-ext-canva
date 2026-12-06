/**
 * CanvaFilterBar — compact inline filter strip for Kind, Dominant Color, and Tags.
 */

import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@grove/ui';
import { QUICK_FILTER_SWATCHES } from '../model/colorUtils';
import type { CanvaFilterState, CanvaItemKind } from '../model/types';

interface CanvaFilterBarProps {
  filter: CanvaFilterState;
  allTags: { tag: string; count: number }[];
  onChange: (next: CanvaFilterState) => void;
  onClear: () => void;
}

const KIND_OPTIONS: { id: CanvaItemKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All types' },
  { id: 'image', label: 'Images' },
  { id: 'typography', label: 'Typography' },
  { id: 'link', label: 'Web Clips' },
  { id: 'color', label: 'Palettes' },
  { id: 'note', label: 'Notes' },
];

export function CanvaFilterBar({ filter, allTags, onChange, onClear }: CanvaFilterBarProps) {
  const hasAny =
    filter.kind !== 'all' || Boolean(filter.tag) || Boolean(filter.colorHex) || Boolean(filter.query);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/50 bg-background px-4 py-2 text-[11px]">
      {/* Kind filter pills */}
      <div className="flex items-center gap-1">
        {KIND_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange({ ...filter, kind: opt.id })}
            className={cn(
              'rounded-md px-2 py-1 transition-colors cursor-pointer',
              filter.kind === opt.id
                ? 'bg-foreground text-background font-medium'
                : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Color swatches */}
      <div className="flex items-center gap-1">
        <span className="mr-1 text-muted-foreground/70">Color</span>
        {QUICK_FILTER_SWATCHES.map((hex) => {
          const active = filter.colorHex?.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              title={hex}
              onClick={() =>
                onChange({ ...filter, colorHex: active ? null : hex })
              }
              className={cn(
                'h-4 w-4 rounded-full border border-foreground/15 transition-transform cursor-pointer hover:scale-110',
                active && 'ring-2 ring-foreground ring-offset-1 ring-offset-background scale-110'
              )}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>

      {/* Top tags */}
      {allTags.length > 0 ? (
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="mr-0.5 text-muted-foreground/70">Tags</span>
          {allTags.slice(0, 8).map(({ tag }) => {
            const active = filter.tag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onChange({ ...filter, tag: active ? null : tag })}
                className={cn(
                  'rounded-full px-2 py-0.5 transition-colors cursor-pointer',
                  active
                    ? 'bg-foreground text-background font-medium'
                    : 'bg-foreground/[0.06] text-muted-foreground hover:text-foreground'
                )}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      ) : null}

      {hasAny ? (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-foreground/8 hover:text-foreground cursor-pointer"
        >
          <X className="h-3 w-3" />
          <span>Reset</span>
        </button>
      ) : null}
    </div>
  );
}
