import { describe, expect, it } from 'vitest';
import { analyzeCanvaItem } from '../src/canva/model/aiAnalyzer';
import { parseMamboAnalysisResponse } from '../src/canva/model/mamboAnalyzer';
import type { CanvaFolder, CanvaItem } from '../src/canva/model/types';

const sampleItem: CanvaItem = {
  id: 'item_1',
  kind: 'image',
  title: 'Mobile screen',
  width: 390,
  height: 844,
  dominantColor: '#09090b',
  palette: ['#09090b'],
  tags: ['twitter'],
  folderIds: ['folder_twitter'],
  favorite: false,
  createdAt: 1,
  updatedAt: 1,
};

const sampleFolders: CanvaFolder[] = [
  { id: 'folder_twitter', name: 'Twitter', parentId: null, tags: ['twitter'], createdAt: 1 },
];

describe('AI description-only analysis', () => {
  it('local analyzer produces only description with no tags or folderId', () => {
    const res = analyzeCanvaItem(sampleItem, sampleFolders);
    expect(res.description).toContain('Dark-toned image reference');
    expect(res.tags).toEqual([]);
    expect(res.folderId).toBeUndefined();
    expect(res.status).toBe('accepted');
  });

  it('Mambo parser extracts description only and ignores tags/folder', () => {
    const raw = `\`\`\`json
{"description": "A sleek dark mobile UI mockup.", "tags": ["mobile", "ui"], "folder": "Twitter"}
\`\`\``;
    const res = parseMamboAnalysisResponse(raw, sampleItem, sampleFolders);
    expect(res).not.toBeNull();
    expect(res?.description).toBe('A sleek dark mobile UI mockup.');
    expect(res?.tags).toEqual([]);
    expect(res?.folderId).toBeUndefined();
    expect(res?.status).toBe('accepted');
  });
});
