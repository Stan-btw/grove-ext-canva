/**
 * Lightweight local AI visual & metadata analyzer for Canva.
 *
 * Produces structured tag, description, and folder suggestions from an item's
 * visual signals (luminance, palette, aspect ratio, kind, title/URL/filename)
 * so the "AI Pending" queue and bottom sidebar status bar work immediately
 * offline, without blocking the UI.
 */

import { getLuminance, hexToRgb, rgbToHsl } from './colorUtils';
import type { CanvaAiSuggestion, CanvaFolder, CanvaItem } from './types';

interface KeywordRule {
  pattern: RegExp;
  tags: string[];
  folderHint?: string;
}

const KEYWORD_RULES: KeywordRule[] = [
  { pattern: /\b(mobile|ios|iphone|android|app|screen)\b/i, tags: ['mobile', 'ui'], folderHint: 'mobile' },
  { pattern: /\b(dashboard|analytics|chart|metric|saas|admin|bento)\b/i, tags: ['dashboard', 'ui'], folderHint: 'dashboard' },
  { pattern: /\b(landing|hero|web|pricing|navbar|website|site)\b/i, tags: ['web', 'landing'], folderHint: 'web' },
  { pattern: /\b(type|font|serif|sans|mono|glyph|specimen|editorial)\b/i, tags: ['typography', 'type'], folderHint: 'typography' },
  { pattern: /\b(poster|print|flyer|cover|book|magazine|editorial|art)\b/i, tags: ['poster', 'editorial'], folderHint: 'posters' },
  { pattern: /\b(icon|logo|brand|identity|mark|symbol)\b/i, tags: ['branding', 'identity'] },
  { pattern: /\b(3d|render|blender|voxel|isometric|clay)\b/i, tags: ['3d', 'render'] },
  { pattern: /\b(photo|photography|camera|portrait|landscape|nature)\b/i, tags: ['photography'] },
  { pattern: /\b(illustration|sketch|drawing|character|comic|anime)\b/i, tags: ['illustration'] },
];

function describeColorMood(hex: string): string[] {
  const lum = getLuminance(hex);
  const rgb = hexToRgb(hex);
  const tags: string[] = [];
  if (lum < 0.28) tags.push('dark-ui');
  else if (lum > 0.78) tags.push('minimal-light');

  if (rgb) {
    const hsl = rgbToHsl(rgb);
    if (hsl.s < 0.12) tags.push('monochrome');
    else if (hsl.s > 0.55) tags.push('vibrant');
  }
  return tags;
}

function describeAspect(width: number, height: number): { tag: string; folderHint?: string } {
  const ratio = width / Math.max(1, height);
  if (ratio < 0.72) return { tag: 'vertical', folderHint: 'posters' };
  if (ratio > 1.55) return { tag: 'widescreen', folderHint: 'web' };
  return { tag: 'balanced' };
}

export function analyzeCanvaItem(item: CanvaItem, folders: CanvaFolder[]): CanvaAiSuggestion {
  const suggested = new Set<string>();
  let folderHint: string | undefined;

  // 1. Kind-based tags
  if (item.kind === 'typography') {
    suggested.add('typography');
    folderHint = 'typography';
  } else if (item.kind === 'link') {
    suggested.add('web-clip');
    folderHint = 'web';
  } else if (item.kind === 'color') {
    suggested.add('palette');
  } else if (item.kind === 'note') {
    suggested.add('note');
  }

  // 2. Color & luminance signals
  for (const tag of describeColorMood(item.dominantColor)) {
    suggested.add(tag);
  }

  // 3. Aspect ratio signals
  const aspect = describeAspect(item.width, item.height);
  if (item.kind === 'image') {
    suggested.add(aspect.tag);
    if (!folderHint && aspect.folderHint) folderHint = aspect.folderHint;
  }

  // 4. Text / filename / URL semantic rules (title/filename take precedence over body notes)
  const primaryCorpus = [item.title, item.filename ?? '', item.url ?? ''].join(' ');
  const secondaryCorpus = item.notes ?? '';
  let keywordFolderHint: string | undefined;

  for (const rule of KEYWORD_RULES) {
    const primaryMatch = rule.pattern.test(primaryCorpus);
    const secondaryMatch = !primaryMatch && rule.pattern.test(secondaryCorpus);
    if (primaryMatch || secondaryMatch) {
      for (const t of rule.tags) suggested.add(t);
      if (rule.folderHint && (primaryMatch || !keywordFolderHint)) {
        keywordFolderHint = rule.folderHint;
      }
    }
  }
  if (keywordFolderHint) folderHint = keywordFolderHint;

  // Filter out tags already present on the item
  const existingLower = new Set(item.tags.map((t) => t.toLowerCase()));
  const finalTags = [...suggested].filter((t) => !existingLower.has(t.toLowerCase())).slice(0, 5);

  // Match folder hint to an existing folder
  let matchedFolderId: string | undefined;
  if (item.folderIds.length === 0 && folderHint) {
    const match = folders.find((f) => f.name.toLowerCase().includes(folderHint!));
    if (match) matchedFolderId = match.id;
  }

  const moodLabel = getLuminance(item.dominantColor) < 0.34 ? 'Dark-toned' : 'Light-toned';
  const dimLabel = `${item.width}×${item.height}`;
  const description = `${moodLabel} ${item.kind} reference (${dimLabel}) · ${item.dominantColor.toUpperCase()}`;

  return {
    tags: finalTags,
    description,
    folderId: matchedFolderId,
    analyzedAt: Date.now(),
    status: 'pending',
  };
}
