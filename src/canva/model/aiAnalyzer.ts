/**
 * Lightweight local AI fallback analyzer for Canva.
 *
 * Produces a concise offline description from an item's visual metadata
 * without generating or modifying tags or folders.
 */

import { getLuminance } from './colorUtils';
import type { CanvaAiSuggestion, CanvaFolder, CanvaItem } from './types';

export function analyzeCanvaItem(item: CanvaItem, _folders: CanvaFolder[]): CanvaAiSuggestion {
  const moodLabel = getLuminance(item.dominantColor) < 0.34 ? 'Dark-toned' : 'Light-toned';
  const dimLabel = `${item.width}×${item.height}`;
  const description = `${moodLabel} ${item.kind} reference (${dimLabel}) · ${item.dominantColor.toUpperCase()}`;

  return {
    tags: [],
    description,
    folderId: undefined,
    analyzedAt: Date.now(),
    status: 'accepted',
  };
}
