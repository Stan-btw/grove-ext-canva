/**
 * Starter folders, smart folders, boards, and rich offline SVG visual specimens
 * so Canva launches with a Reflo-grade visual library out of the box.
 */

import type {
  CanvaBoard,
  CanvaFolder,
  CanvaItem,
  CanvaLibraryState,
  CanvaSmartFolder,
} from './types';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function makeStarterPoster(
  w: number,
  h: number,
  bg: string,
  fg: string,
  accent: string,
  title: string,
  subtitle: string,
  motif: 'grid' | 'circles' | 'bars' | 'split' | 'frame'
): string {
  let shapes = '';
  if (motif === 'grid') {
    shapes = `
      <rect x="${w * 0.08}" y="${h * 0.14}" width="${w * 0.38}" height="${h * 0.28}" rx="12" fill="${accent}" opacity="0.9"/>
      <rect x="${w * 0.52}" y="${h * 0.14}" width="${w * 0.4}" height="${h * 0.44}" rx="12" fill="${fg}" opacity="0.1"/>
      <rect x="${w * 0.08}" y="${h * 0.48}" width="${w * 0.38}" height="${h * 0.32}" rx="12" fill="${fg}" opacity="0.08"/>
      <rect x="${w * 0.52}" y="${h * 0.64}" width="${w * 0.4}" height="${h * 0.16}" rx="12" fill="${accent}" opacity="0.35"/>`;
  } else if (motif === 'circles') {
    shapes = `
      <circle cx="${w * 0.5}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.28}" fill="${accent}" opacity="0.9"/>
      <circle cx="${w * 0.62}" cy="${h * 0.5}" r="${Math.min(w, h) * 0.18}" fill="${fg}" opacity="0.16"/>`;
  } else if (motif === 'bars') {
    shapes = `
      <rect x="${w * 0.1}" y="${h * 0.2}" width="${w * 0.16}" height="${h * 0.55}" rx="8" fill="${fg}" opacity="0.16"/>
      <rect x="${w * 0.31}" y="${h * 0.32}" width="${w * 0.16}" height="${h * 0.43}" rx="8" fill="${accent}" opacity="0.9"/>
      <rect x="${w * 0.52}" y="${h * 0.14}" width="${w * 0.16}" height="${h * 0.61}" rx="8" fill="${fg}" opacity="0.28"/>
      <rect x="${w * 0.73}" y="${h * 0.4}" width="${w * 0.17}" height="${h * 0.35}" rx="8" fill="${accent}" opacity="0.5"/>`;
  } else if (motif === 'split') {
    shapes = `
      <rect x="0" y="0" width="${w * 0.46}" height="${h}" fill="${accent}"/>
      <rect x="${w * 0.54}" y="${h * 0.16}" width="${w * 0.36}" height="${h * 0.12}" rx="6" fill="${fg}" opacity="0.2"/>
      <rect x="${w * 0.54}" y="${h * 0.34}" width="${w * 0.28}" height="${h * 0.08}" rx="4" fill="${fg}" opacity="0.12"/>
      <rect x="${w * 0.54}" y="${h * 0.52}" width="${w * 0.36}" height="${h * 0.3}" rx="10" fill="${fg}" opacity="0.08"/>`;
  } else {
    shapes = `
      <rect x="${w * 0.07}" y="${h * 0.09}" width="${w * 0.86}" height="${h * 0.64}" rx="14" fill="${fg}" opacity="0.07" stroke="${fg}" stroke-opacity="0.12"/>
      <circle cx="${w * 0.14}" cy="${h * 0.16}" r="5" fill="${accent}"/>
      <circle cx="${w * 0.19}" cy="${h * 0.16}" r="5" fill="${fg}" opacity="0.25"/>
      <rect x="${w * 0.13}" y="${h * 0.26}" width="${w * 0.5}" height="${h * 0.08}" rx="4" fill="${fg}" opacity="0.82"/>
      <rect x="${w * 0.13}" y="${h * 0.4}" width="${w * 0.72}" height="${h * 0.24}" rx="8" fill="${accent}" opacity="0.25"/>`;
  }

  return svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect width="${w}" height="${h}" fill="${bg}"/>
      ${shapes}
      <text x="${w * 0.08}" y="${h * 0.86}" fill="${fg}" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="${Math.round(Math.min(w, h) * 0.068)}" font-weight="600" letter-spacing="-0.02em">${title}</text>
      <text x="${w * 0.08}" y="${h * 0.93}" fill="${fg}" opacity="0.58" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="${Math.round(Math.min(w, h) * 0.042)}">${subtitle}</text>
    </svg>
  `);
}

export function createStarterLibrary(now = Date.now()): CanvaLibraryState {
  const folders: CanvaFolder[] = [
    { id: 'folder_mobile', name: 'Mobile', parentId: null, createdAt: now - 86_400_000 * 6 },
    { id: 'folder_web', name: 'Web', parentId: null, createdAt: now - 86_400_000 * 5 },
    { id: 'folder_dashboard', name: 'Dashboard', parentId: null, createdAt: now - 86_400_000 * 4 },
    { id: 'folder_typography', name: 'Typography', parentId: null, createdAt: now - 86_400_000 * 3 },
    { id: 'folder_posters', name: 'Posters', parentId: null, createdAt: now - 86_400_000 * 2 },
    { id: 'folder_editorial', name: 'Editorial', parentId: 'folder_posters', createdAt: now - 86_400_000 },
  ];

  const smartFolders: CanvaSmartFolder[] = [
    {
      id: 'sf_screenshots',
      name: 'Screenshots',
      rules: {
        matchMode: 'any',
        filenamePattern: 'Screenshot*, Screen Shot*, Capture d’écran*, Capture d\'écran*, CleanShot*',
        tagsAny: ['screenshot'],
      },
      createdAt: now - 86_400_000 * 5,
    },
    {
      id: 'sf_dark',
      name: 'Dark Interfaces',
      rules: { darkOnly: true },
      createdAt: now - 86_400_000 * 4,
    },
    {
      id: 'sf_type',
      name: 'Typography',
      rules: { kinds: ['typography'] },
      createdAt: now - 86_400_000 * 3,
    },
    {
      id: 'sf_fav',
      name: 'Starred Picks',
      rules: { favoriteOnly: true },
      createdAt: now - 86_400_000 * 2,
    },
  ];

  const items: CanvaItem[] = [
    {
      id: 'ref_01',
      kind: 'typography',
      title: 'Inter Display · Swiss Grid',
      fontFamily: 'Inter, -apple-system, sans-serif',
      sampleText: 'Aa',
      notes: 'Tight negative tracking (-0.04em) for editorial headers and hero numerals.',
      width: 440,
      height: 440,
      dominantColor: '#fafafa',
      palette: ['#fafafa', '#18181b', '#71717a', '#e4e4e7'],
      tags: ['typography', 'sans', 'swiss'],
      folderIds: ['folder_typography'],
      favorite: true,
      createdAt: now - 3_600_000 * 14,
      updatedAt: now - 3_600_000 * 14,
    },
    {
      id: 'ref_02',
      kind: 'image',
      title: 'Graphite Bento Dashboard',
      previewDataUrl: makeStarterPoster(720, 480, '#111114', '#fafafa', '#52525b', 'Bento Telemetry', 'Dark Zinc UI · 12-col grid', 'grid'),
      width: 720,
      height: 480,
      dominantColor: '#111114',
      palette: ['#111114', '#27272a', '#52525b', '#fafafa'],
      tags: ['dashboard', 'dark-ui', 'bento'],
      folderIds: ['folder_dashboard'],
      favorite: true,
      createdAt: now - 3_600_000 * 13,
      updatedAt: now - 3_600_000 * 13,
    },
    {
      id: 'ref_03',
      kind: 'image',
      title: 'Solaris Editorial Poster',
      previewDataUrl: makeStarterPoster(460, 640, '#1c1917', '#fafaf9', '#d97706', 'SOLARIS 04', 'Exhibition · Zurich 2026', 'circles'),
      width: 460,
      height: 640,
      dominantColor: '#1c1917',
      palette: ['#1c1917', '#d97706', '#f59e0b', '#fafaf9'],
      tags: ['poster', 'editorial', 'print'],
      folderIds: ['folder_posters', 'folder_editorial'],
      favorite: true,
      ai: {
        tags: ['warm-accent', 'swiss-grid'],
        description: 'Dark-toned editorial poster with amber focal circle.',
        analyzedAt: now - 1_800_000,
        status: 'pending',
      },
      createdAt: now - 3_600_000 * 12,
      updatedAt: now - 3_600_000 * 12,
    },
    {
      id: 'ref_04',
      kind: 'image',
      title: 'Minimal Mobile Wallet',
      previewDataUrl: makeStarterPoster(420, 680, '#f4f4f5', '#18181b', '#27272a', 'Wallet Card', 'iOS Surface · Flat hierarchy', 'bars'),
      width: 420,
      height: 680,
      dominantColor: '#f4f4f5',
      palette: ['#f4f4f5', '#18181b', '#71717a', '#d4d4d8'],
      tags: ['mobile', 'ios', 'minimal'],
      folderIds: ['folder_mobile'],
      favorite: false,
      createdAt: now - 3_600_000 * 11,
      updatedAt: now - 3_600_000 * 11,
    },
    {
      id: 'ref_05',
      kind: 'image',
      title: 'Cobalt Studio Split Hero',
      previewDataUrl: makeStarterPoster(760, 460, '#0f172a', '#f8fafc', '#2563eb', 'Studio 09', 'Split layout · Asymmetric grid', 'split'),
      width: 760,
      height: 460,
      dominantColor: '#0f172a',
      palette: ['#0f172a', '#2563eb', '#60a5fa', '#f8fafc'],
      tags: ['web', 'landing', 'dark-ui'],
      folderIds: ['folder_web'],
      favorite: false,
      createdAt: now - 3_600_000 * 10,
      updatedAt: now - 3_600_000 * 10,
    },
    {
      id: 'ref_06',
      kind: 'typography',
      title: 'Instrument Serif Specimen',
      fontFamily: 'Georgia, "Times New Roman", serif',
      sampleText: 'Rg',
      notes: 'High-contrast serif pairing nicely with crisp zinc sans-serif metadata.',
      width: 420,
      height: 520,
      dominantColor: '#18181b',
      palette: ['#18181b', '#fafafa', '#a1a1aa'],
      tags: ['typography', 'serif', 'editorial'],
      folderIds: ['folder_typography'],
      favorite: false,
      createdAt: now - 3_600_000 * 9,
      updatedAt: now - 3_600_000 * 9,
    },
    {
      id: 'ref_07',
      kind: 'image',
      title: 'Desktop Browser Chrome Study',
      previewDataUrl: makeStarterPoster(820, 500, '#18181b', '#f4f4f5', '#a1a1aa', 'Borderless Shell', 'macOS window chrome study', 'frame'),
      width: 820,
      height: 500,
      dominantColor: '#18181b',
      palette: ['#18181b', '#27272a', '#a1a1aa', '#f4f4f5'],
      tags: ['desktop', 'macos', 'dark-ui'],
      folderIds: ['folder_dashboard'],
      favorite: true,
      createdAt: now - 3_600_000 * 8,
      updatedAt: now - 3_600_000 * 8,
    },
    {
      id: 'ref_08',
      kind: 'color',
      title: 'Nordic Slate & Rust Palette',
      notes: 'Balanced neutral base with a single warm terracotta focal point.',
      width: 520,
      height: 360,
      dominantColor: '#27272a',
      palette: ['#09090b', '#27272a', '#71717a', '#e4e4e7', '#c2410c'],
      tags: ['palette', 'color', 'neutral'],
      folderIds: [],
      favorite: false,
      ai: {
        tags: ['brand-palette', 'warm-neutral'],
        description: '5-stop monochrome zinc ramp with terracotta accent.',
        analyzedAt: now - 1_200_000,
        status: 'pending',
      },
      createdAt: now - 3_600_000 * 7,
      updatedAt: now - 3_600_000 * 7,
    },
    {
      id: 'ref_09',
      kind: 'image',
      title: 'Botanical Monograph Cover',
      previewDataUrl: makeStarterPoster(480, 620, '#f5f5f4', '#1c1917', '#15803d', 'Flora Vol. II', 'Botanical archival print', 'circles'),
      width: 480,
      height: 620,
      dominantColor: '#f5f5f4',
      palette: ['#f5f5f4', '#15803d', '#4ade80', '#1c1917'],
      tags: ['poster', 'print'],
      folderIds: ['folder_posters'],
      favorite: false,
      createdAt: now - 3_600_000 * 6,
      updatedAt: now - 3_600_000 * 6,
    },
    {
      id: 'ref_10',
      kind: 'note',
      title: 'Visual Rhythm Principles',
      notes:
        'Keep 12px outer gutters, 8px card gaps, and zero decorative borders on dense reference walls. Let imagery and natural aspect ratios carry the hierarchy.',
      width: 460,
      height: 340,
      dominantColor: '#18181b',
      palette: ['#18181b', '#3f3f46', '#fafafa'],
      tags: [],
      folderIds: [],
      favorite: false,
      createdAt: now - 3_600_000 * 5,
      updatedAt: now - 3_600_000 * 5,
    },
    {
      id: 'ref_11',
      kind: 'image',
      title: 'Spatial Analytics Canvas',
      previewDataUrl: makeStarterPoster(680, 520, '#09090b', '#fafafa', '#0891b2', 'Signal Map', 'Realtime telemetry blocks', 'bars'),
      width: 680,
      height: 520,
      dominantColor: '#09090b',
      palette: ['#09090b', '#0891b2', '#22d3ee', '#fafafa'],
      tags: ['dashboard', 'analytics', 'dark-ui'],
      folderIds: ['folder_dashboard'],
      favorite: false,
      createdAt: now - 3_600_000 * 4,
      updatedAt: now - 3_600_000 * 4,
    },
    {
      id: 'ref_12',
      kind: 'image',
      title: 'Crimson Bauhaus Study',
      previewDataUrl: makeStarterPoster(500, 500, '#fafaf9', '#18181b', '#dc2626', 'BAUHAUS 19', 'Geometric balance study', 'split'),
      width: 500,
      height: 500,
      dominantColor: '#dc2626',
      palette: ['#dc2626', '#fafaf9', '#18181b', '#71717a'],
      tags: ['poster', 'geometric'],
      folderIds: ['folder_posters', 'folder_editorial'],
      favorite: true,
      createdAt: now - 3_600_000 * 3,
      updatedAt: now - 3_600_000 * 3,
    },
    {
      id: 'ref_13',
      kind: 'link',
      title: 'Linear Design System Notes',
      url: 'https://linear.app',
      notes: 'Reference for high-craft monochrome contrast, keyboard-first command palettes, and subtle motion curves.',
      width: 560,
      height: 360,
      dominantColor: '#121215',
      palette: ['#121215', '#27272a', '#a1a1aa', '#fafafa'],
      tags: ['web', 'design-system'],
      folderIds: ['folder_web'],
      favorite: false,
      createdAt: now - 3_600_000 * 2,
      updatedAt: now - 3_600_000 * 2,
    },
    {
      id: 'ref_14',
      kind: 'image',
      title: 'Mobile Audio Player Sheet',
      previewDataUrl: makeStarterPoster(400, 640, '#18181b', '#fafafa', '#7c3aed', 'Now Playing', 'Gesture sheet · Spatial blur', 'frame'),
      width: 400,
      height: 640,
      dominantColor: '#18181b',
      palette: ['#18181b', '#7c3aed', '#a78bfa', '#fafafa'],
      tags: ['mobile', 'audio', 'dark-ui'],
      folderIds: ['folder_mobile'],
      favorite: false,
      ai: {
        tags: ['media-player', 'glassmorphism'],
        description: 'Vertical mobile media sheet with violet accent.',
        analyzedAt: now - 600_000,
        status: 'pending',
      },
      createdAt: now - 3_600_000,
      updatedAt: now - 3_600_000,
    },
  ];

  const boards: CanvaBoard[] = [
    {
      id: 'board_1',
      name: 'Board 1',
      placements: [
        { id: 'bp_1', itemId: 'ref_01', x: -340, y: -180, width: 220, height: 220, zIndex: 1 },
        { id: 'bp_2', itemId: 'ref_02', x: -90, y: -200, width: 320, height: 214, zIndex: 2 },
        { id: 'bp_3', itemId: 'ref_03', x: 260, y: -210, width: 210, height: 292, zIndex: 3 },
        { id: 'bp_4', itemId: 'ref_08', x: -340, y: 70, width: 260, height: 180, zIndex: 4 },
        { id: 'bp_5', itemId: 'ref_07', x: -50, y: 50, width: 280, height: 170, zIndex: 5 },
      ],
      viewport: { x: 0, y: 0, zoom: 1 },
      createdAt: now - 86_400_000,
      updatedAt: now - 3_600_000,
    },
  ];

  return {
    version: 2,
    activeLibraryId: 'lib_default',
    libraries: [{ id: 'lib_default', name: 'Design References' }],
    items,
    folders,
    smartFolders,
    boards,
    viewMode: 'justified',
    sortBy: 'newest',
    sortDir: 'desc',
    density: 46,
    gap: 10,
    itemInfo: {
      showTitle: false,
      showSubtitle: false,
      showRating: false,
      showTags: false,
      showColors: false,
      showBadges: true,
    },
    includeSubfolders: true,
    aiPaused: true,
  };
}
