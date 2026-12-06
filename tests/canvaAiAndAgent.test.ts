import { describe, expect, it } from 'vitest';
import { canvaTools, setCanvaSnapshotProvider } from '../../../lib/ai/tools/canva';
import { CanvaAgentExtension } from '../agent';
import { serializeCanvaLibrary } from '../agent/serializers';
import { analyzeCanvaItem } from '../model/aiAnalyzer';
import { createStarterLibrary } from '../model/defaults';
import {
  isMamboAgent,
  MAMBO_AGENT_ID,
  parseMamboAnalysisResponse,
} from '../model/mamboAnalyzer';

describe('canva Mambo analyzer, serializer, and agent tools', () => {
  const lib = createStarterLibrary(1_700_000_000_000);

  it('analyzes un-analyzed items into pending AI suggestions with tags and folder hints', () => {
    const candidate = {
      ...lib.items[0],
      kind: 'image' as const,
      title: 'Minimal Mobile iOS Onboarding Screen',
      tags: [],
      folderIds: [],
      dominantColor: '#09090b',
      width: 390,
      height: 844,
    };
    const suggestion = analyzeCanvaItem(candidate, lib.folders);
    expect(suggestion.status).toBe('pending');
    expect(suggestion.tags).toContain('mobile');
    expect(suggestion.tags).toContain('dark-ui');
    expect(suggestion.folderId).toBe('folder_mobile');
  });

  it('parses Mambo JSON responses cleanly and attributes them to Mambo', () => {
    const candidate = { ...lib.items[0], tags: [], folderIds: [] };
    const raw = `\`\`\`json
{"tags": ["Swiss Grid", "Minimal", "#editorial"], "description": "Clean typographic specimen on light surface.", "folder": "Typography"}
\`\`\``;
    const parsed = parseMamboAnalysisResponse(raw, candidate, lib.folders);
    expect(parsed).not.toBeNull();
    expect(parsed?.analyzedBy).toBe('Mambo');
    expect(parsed?.tags).toEqual(['swiss-grid', 'minimal', 'editorial']);
    expect(parsed?.folderId).toBe('folder_typography');
  });

  it('serializes library context inside <canva_context> envelope', () => {
    const xml = serializeCanvaLibrary(lib);
    expect(xml).toContain('<canva_context>');
    expect(xml).toContain('Design References');
    expect(xml).toContain('Board 1');
  });

  it('executes canva_list_items, canva_read_item, and canva_create_item cleanly', async () => {
    setCanvaSnapshotProvider(() => lib);
    const listTool = canvaTools.find((t) => t.name === 'canva_list_items')!;
    const readTool = canvaTools.find((t) => t.name === 'canva_read_item')!;
    const createTool = canvaTools.find((t) => t.name === 'canva_create_item')!;

    const ctx = {
      settings: {} as never,
      agent: { id: MAMBO_AGENT_ID, name: 'Mambo' } as never,
      requestId: 'test-req',
      customTools: [],
      delegationDepth: 0,
    };

    const listRes = JSON.parse(await listTool.execute({ aiPending: true }, ctx));
    expect(listRes.total).toBe(3);

    const readRes = JSON.parse(await readTool.execute({ id: 'ref_01' }, ctx));
    expect(readRes.title).toContain('Inter Display');

    const createRes = JSON.parse(
      await createTool.execute(
        { kind: 'note', title: 'Direction Note', notes: 'Focus on Swiss grids', tags: ['grid'] },
        ctx
      )
    );
    expect(createRes.created.title).toBe('Direction Note');
    expect(createRes.created.tags).toEqual(['grid']);

    setCanvaSnapshotProvider(null);
  });

  it('routes canva_* tools to Mambo without modifying Mambo system prompt', async () => {
    // Mambo's system prompt must never be mutated by CanvaAgentExtension
    expect(CanvaAgentExtension.onBeforeChatGenerate).toBeUndefined();
    expect(isMamboAgent({ id: MAMBO_AGENT_ID, name: 'Mambo' })).toBe(true);
    expect(isMamboAgent({ id: 'custom-id', name: 'Mambo' })).toBe(true);
    expect(isMamboAgent({ id: 'canva-agent', name: 'Canva' })).toBe(false);

    setCanvaSnapshotProvider(() => lib);
    const allowed = await CanvaAgentExtension.executeToolFallback!(
      'canva_list_items',
      {},
      { id: MAMBO_AGENT_ID, name: 'Mambo' } as never,
      'req-mambo'
    );
    expect(allowed).toContain('"total"');

    const denied = await CanvaAgentExtension.executeToolFallback!(
      'canva_list_items',
      {},
      { id: 'canva-agent', name: 'Canva' } as never,
      'req-obsolete'
    );
    expect(denied).toContain('only available to Mambo');
    setCanvaSnapshotProvider(null);
  });
});
