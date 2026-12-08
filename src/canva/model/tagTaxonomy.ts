/**
 * Controlled multi-axis tag taxonomy, alias normalizer, and description↔tag
 * coherence guard for Canva 2.0 AI analysis.
 *
 * Keeps tags atomic, English, deduplicated, and search-friendly so small VLMs
 * (e.g. LFM3-Omni-2B) neither invent endless synonyms nor blindly copy
 * unrelated tags across images.
 */

import type { CanvaItem } from './types';

export const CANONICAL_TAG_AXES: Record<string, readonly string[]> = {
  medium: [
    'photo',
    'illustration',
    'digital-art',
    'anime',
    '3d-render',
    'sketch',
    'painterly',
    'collage',
    'vector',
    'screenshot',
    'meme',
  ],
  subject: [
    'woman',
    'man',
    'character',
    'animal',
    'landscape',
    'architecture',
    'street',
    'interior',
    'food',
    'fashion',
    'nature',
    'object',
    'fantasy',
    'sci-fi',
  ],
  framing: [
    'portrait',
    'close-up',
    'upper-body',
    'full-body',
    'from-behind',
    'profile',
    'wide-shot',
    'macro',
    'character-sheet',
    'multi-panel',
  ],
  style: [
    'minimal',
    'editorial',
    'cinematic',
    'surreal',
    'dark-fantasy',
    'pop-art',
    'vintage',
    'abstract',
    'monochrome',
    'pastel',
    'vibrant',
    'high-contrast',
    'rim-light',
    'neon',
    'night',
    'sunset',
  ],
  design: [
    'ui',
    'dark-ui',
    'light-ui',
    'mobile',
    'desktop',
    'web',
    'dashboard',
    'landing',
    'bento',
    'poster',
    'typography',
    'serif',
    'sans',
    'swiss',
    'design-system',
    'icon',
    'palette',
  ],
  mood: [
    'sexy',
    'lewd',
    'nsfw',
    'lingerie',
    'swimwear',
    'floral',
    'beach',
    'urban',
    'cozy',
    'dramatic',
    'cute',
    'humor',
  ],
};

export const CANONICAL_TAGS: ReadonlySet<string> = new Set(
  Object.values(CANONICAL_TAG_AXES).flat()
);

/** Map French terms, plurals, and common VLM variants to a single canonical tag. */
export const TAG_ALIASES: Record<string, string> = {
  femme: 'woman',
  female: 'woman',
  girl: 'woman',
  girls: 'woman',
  lady: 'woman',
  women: 'woman',
  homme: 'man',
  male: 'man',
  boy: 'man',
  men: 'man',
  florale: 'floral',
  fleure: 'floral',
  fleur: 'floral',
  fleurs: 'floral',
  flower: 'floral',
  flowers: 'floral',
  botanical: 'floral',
  photograph: 'photo',
  photography: 'photo',
  photorealistic: 'photo',
  photoshoot: 'photo',
  'anime-style': 'anime',
  'anime-portrait': 'anime',
  'anime-character': 'anime',
  'anime-characters': 'anime',
  'anime-lighting': 'anime',
  manga: 'anime',
  minimalist: 'minimal',
  minimalism: 'minimal',
  'minimal-light': 'minimal',
  'minimal-dark': 'minimal',
  interface: 'ui',
  'ui-design': 'ui',
  'user-interface': 'ui',
  'interface-decran': 'ui',
  'interface-mobile': 'ui',
  'dark-mode': 'dark-ui',
  'light-mode': 'light-ui',
  'capture-decran': 'screenshot',
  'capture-d-ecran': 'screenshot',
  'screen-capture': 'screenshot',
  '3d': '3d-render',
  cgi: '3d-render',
  blender: '3d-render',
  render: '3d-render',
  'vibrant-color': 'vibrant',
  'vibrant-colors': 'vibrant',
  colorful: 'vibrant',
  'editorial-portrait': 'portrait',
  'close-portrait': 'portrait',
  'food-photography': 'food',
  dessert: 'food',
  'street-photography': 'street',
  'night-urban-photography': 'street',
  type: 'typography',
  lettering: 'typography',
  font: 'typography',
  skimpy: 'sexy',
  sensual: 'sexy',
  provocative: 'sexy',
  abstrait: 'abstract',
  'landing-page': 'landing',
  'swiss-grid': 'swiss',
  'red-haired': 'redhead',
  ginger: 'redhead',
  'painterly-illustration': 'painterly',
  'surreal-composition': 'surreal',
  'character-design': 'character',
};

/** Low-signal / structural tags that pollute search and should never be suggested. */
const BLOCKED_TAGS: ReadonlySet<string> = new Set([
  'image',
  'picture',
  'digital',
  'art',
  'general',
  'balanced',
  'vertical',
  'horizontal',
  'widescreen',
  'square',
  'background',
  'color',
  'image-studio',
  'couleur-dominante',
  'ai-generated',
]);

function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Normalize a raw tag into a clean canonical kebab-case ASCII tag, or null if unusable. */
export function normalizeTag(raw: string): string | null {
  const cleaned = stripDiacritics(String(raw))
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!cleaned || cleaned.length < 2 || cleaned.length > 24) return null;

  const resolved = TAG_ALIASES[cleaned] ?? cleaned;
  if (BLOCKED_TAGS.has(resolved)) return null;

  // Reject over-specific compound sentences (e.g. "model-in-exaggerated-coat")
  const parts = resolved.split('-');
  if (parts.length > 2 && !CANONICAL_TAGS.has(resolved)) return null;

  return resolved;
}

export interface ControlledVocabulary {
  allowedSet: Set<string>;
  extraUserTags: string[];
  promptBlock: string;
}

/**
 * Build the controlled vocabulary from the canonical multi-axis taxonomy plus
 * clean user-accepted custom tags (placed FIRST so small VLMs prioritize them).
 */
export function buildControlledVocabulary(userLibraryTags: string[] = []): ControlledVocabulary {
  const allowedSet = new Set<string>(CANONICAL_TAGS);
  const extraUserTags: string[] = [];

  for (const raw of userLibraryTags) {
    const normalized = normalizeTag(raw);
    if (!normalized || allowedSet.has(normalized)) continue;
    allowedSet.add(normalized);
    extraUserTags.push(normalized);
    if (extraUserTags.length >= 30) break;
  }

  const lines: string[] = [];
  if (extraUserTags.length > 0) {
    lines.push(`User custom tags (check these FIRST and use any that match): ${extraUserTags.join(', ')}`);
  }
  lines.push(
    `Medium: ${CANONICAL_TAG_AXES.medium.join(', ')}`,
    `Subject: ${CANONICAL_TAG_AXES.subject.join(', ')}`,
    `Framing: ${CANONICAL_TAG_AXES.framing.join(', ')}`,
    `Style: ${CANONICAL_TAG_AXES.style.join(', ')}`,
    `Design/UI: ${CANONICAL_TAG_AXES.design.join(', ')}`,
    `Mood/Theme: ${CANONICAL_TAG_AXES.mood.join(', ')}`
  );

  return {
    allowedSet,
    extraUserTags,
    promptBlock: lines.join('\n'),
  };
}

const UI_TAGS = new Set([
  'screenshot',
  'ui',
  'dark-ui',
  'light-ui',
  'dashboard',
  'mobile',
  'desktop',
  'web',
  'landing',
  'bento',
  'design-system',
]);

const HUMAN_TAGS = new Set([
  'woman',
  'man',
  'portrait',
  'upper-body',
  'full-body',
  'from-behind',
]);

const SENSUAL_TAGS = new Set(['sexy', 'lewd', 'nsfw', 'lingerie', 'swimwear']);

const UI_EVIDENCE_RE =
  /\b(ui|interface|screen|screenshot|app|website|web\s*page|dashboard|button|sidebar|menu|modal|card|chat|window|browser|code|terminal|layout|header|navbar|typography|poster|text\s+overlay|widget|mobile|desktop|iphone|macos)\b/i;

const HUMAN_EVIDENCE_RE =
  /\b(woman|women|man|men|girl|boy|person|people|model|character|figure|portrait|face|couple|lady|female|male|demon|angel|warrior|knight|officer|swimmer|human|selfie|bride|dancer|singer|actor|actress|she|her|his|him|they)\b/i;

const FLORAL_EVIDENCE_RE =
  /\b(flower|flowers|floral|petal|petals|rose|roses|blossom|bloom|bouquet|botanical|garden|daisy|lily|tulip|cherry\s*blossom|leaves|leaf|foliage|plant|plants)\b/i;

const SENSUAL_EVIDENCE_RE =
  /\b(lingerie|bikini|swimwear|swimsuit|nude|naked|intimate|revealing|sensual|erotic|cleavage|bare|underwear|bra|panties|corset|skimpy|provocative|seductive|thong|boudoir|topless|nsfw|lewd|sexy|kissing|romantic|thigh|stockings|garter)\b/i;

function isTagCoherentWithDescription(
  tag: string,
  description: string | undefined,
  item: CanvaItem
): boolean {
  if (!description || description.trim().length < 12) return true;
  const titleLower = (item.title || '').toLowerCase();

  if (UI_TAGS.has(tag)) {
    if (item.kind === 'link' || item.kind === 'typography') return true;
    if (/screenshot|capture|screen\s*shot|ui|figma|dashboard/i.test(titleLower)) return true;
    return UI_EVIDENCE_RE.test(description);
  }

  if (HUMAN_TAGS.has(tag)) {
    return HUMAN_EVIDENCE_RE.test(description);
  }

  if (tag === 'floral') {
    return FLORAL_EVIDENCE_RE.test(description);
  }

  if (SENSUAL_TAGS.has(tag)) {
    return SENSUAL_EVIDENCE_RE.test(description);
  }

  return true;
}

/**
 * Normalize, deduplicate, enforce vocabulary discipline (canonical + user tags,
 * at most 1 description-grounded new tag), and drop tags that contradict the
 * model's own factual description.
 */
export function filterCoherentTags(
  rawTags: unknown[],
  description: string | undefined,
  item: CanvaItem,
  allowedVocab: ReadonlySet<string> = CANONICAL_TAGS
): string[] {
  const existingLower = new Set(
    item.tags.map((t) => normalizeTag(t) ?? t.trim().toLowerCase())
  );
  const descLower = (description ?? '').toLowerCase();

  const keptKnown: string[] = [];
  const keptNew: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawTags) {
    const tag = normalizeTag(String(raw));
    if (!tag || seen.has(tag) || existingLower.has(tag)) continue;
    if (!isTagCoherentWithDescription(tag, description, item)) continue;
    seen.add(tag);

    if (allowedVocab.has(tag)) {
      keptKnown.push(tag);
    } else if (
      keptNew.length < 1 &&
      tag.length <= 18 &&
      (!descLower || tag.split('-').some((part) => part.length >= 3 && descLower.includes(part)))
    ) {
      keptNew.push(tag);
    }
  }

  return [...keptKnown, ...keptNew].slice(0, 5);
}
