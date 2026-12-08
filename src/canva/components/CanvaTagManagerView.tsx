/**
 * CanvaTagManagerView — Sooty-style Tag Manager to browse all tags,
 * filter references by tag, rename tags globally, or delete unused/unwanted tags.
 */

import React, { useMemo, useState } from 'react';
import { Check, Pencil, Search, Tag, Trash2, X } from 'lucide-react';

interface CanvaTagManagerViewProps {
  allTags: { tag: string; count: number }[];
  onSelectTag: (tag: string) => void;
  onRenameTag: (oldTag: string, newTag: string) => void;
  onDeleteTag: (tag: string) => void;
}

export function CanvaTagManagerView({
  allTags,
  onSelectTag,
  onRenameTag,
  onDeleteTag,
}: CanvaTagManagerViewProps) {
  const [query, setQuery] = useState('');
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allTags;
    return allTags.filter((t) => t.tag.toLowerCase().includes(q));
  }, [allTags, query]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-background p-5 select-none">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold text-foreground">Tag Manager</h2>
          <p className="text-[11px] text-muted-foreground">
            {allTags.length} tag{allTags.length === 1 ? '' : 's'} across your library
          </p>
        </div>

        <div className="relative w-60">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tags…"
            className="h-8 w-full rounded-lg bg-foreground/[0.05] pl-8 pr-7 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/30"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="my-auto text-center text-[12px] text-muted-foreground">
          {allTags.length === 0 ? 'No tags in your library yet.' : 'No matching tags.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 overflow-y-auto pb-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map(({ tag, count }) => {
            const isEditing = editingTag === tag;
            return (
              <div
                key={tag}
                className="group flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-foreground/[0.03] px-3 py-2.5 transition-colors hover:bg-foreground/[0.06]"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onRenameTag(tag, draft);
                      setEditingTag(null);
                    }}
                    className="flex flex-1 items-center gap-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="h-6 flex-1 rounded bg-background px-2 text-[12px] text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/40"
                    />
                    <button
                      type="submit"
                      className="flex h-6 w-6 items-center justify-center rounded bg-foreground text-background cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTag(null)}
                      className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectTag(tag)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <Tag className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                      <span className="truncate text-[12px] font-medium text-foreground">
                        #{tag}
                      </span>
                      <span className="ml-auto rounded-full bg-foreground/[0.07] px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                        {count}
                      </span>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        title="Rename tag"
                        onClick={() => {
                          setEditingTag(tag);
                          setDraft(tag);
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Remove tag from all items"
                        onClick={() => onDeleteTag(tag)}
                        className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
