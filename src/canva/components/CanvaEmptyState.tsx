/**
 * CanvaEmptyState — clean Graphite & Zinc drop-zone state when a view has no matches.
 */

import React from 'react';
import { FolderInput, ImagePlus, Link2, RotateCcw } from 'lucide-react';

interface CanvaEmptyStateProps {
  hasFilters: boolean;
  onClearFilters: () => void;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onAddUrl: () => void;
}

export function CanvaEmptyState({
  hasFilters,
  onClearFilters,
  onImportFiles,
  onImportFolder,
  onAddUrl,
}: CanvaEmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-background p-8 text-center">
      <div className="max-w-sm space-y-3">
        <div className="text-[14px] font-semibold text-foreground">
          {hasFilters ? 'No matching references' : 'Drop visual references here'}
        </div>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          {hasFilters
            ? 'Try clearing your search query, tag, or color filter.'
            : 'Drag & drop images from Finder, press ⌘V to paste an image or URL, or import a folder.'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {hasFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[12px] font-medium text-background hover:opacity-90 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filters</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onImportFiles}
                className="flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[12px] font-medium text-background hover:opacity-90 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Import Files</span>
              </button>
              <button
                type="button"
                onClick={onImportFolder}
                className="flex items-center gap-1.5 rounded-lg bg-foreground/[0.08] px-3 py-1.5 text-[12px] text-foreground hover:bg-foreground/15 cursor-pointer"
              >
                <FolderInput className="h-3.5 w-3.5" />
                <span>Import Folder</span>
              </button>
              <button
                type="button"
                onClick={onAddUrl}
                className="flex items-center gap-1.5 rounded-lg bg-foreground/[0.08] px-3 py-1.5 text-[12px] text-foreground hover:bg-foreground/15 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Add URL</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
