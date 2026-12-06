/**
 * Mambo multimodal visual analyzer for Canva 2.0.
 *
 * Uses the user's Mambo agent (`id: 'lfm3-omni'`, LFM3-Omni multimodal local model)
 * WITHOUT modifying Mambo's system prompt:
 * - Never writes to Mambo's agent config or instructions.md.
 * - Passes Mambo's existing systemPrompt verbatim (never appended or overridden).
 * - Sends the visual reference image + tagging request strictly in the user message.
 * - Handles both JSON and concise natural-language replies from Mambo.
 */

import type { GroveAgent } from "../../types";
import { analyzeCanvaItem } from './aiAnalyzer';
import type { CanvaAiSuggestion, CanvaFolder, CanvaItem } from './types';

export const MAMBO_AGENT_ID = 'lfm3-omni';
export const MAMBO_AGENT_NAME = 'Mambo';

export interface MamboAnalysisOutcome {
  suggestion: CanvaAiSuggestion;
  source: 'Mambo' | 'Local';
  error?: string;
}

export function isMamboAgent(agent: Pick<GroveAgent, 'id' | 'name'> | null | undefined): boolean {
  if (!agent) return false;
  if (agent.id === MAMBO_AGENT_ID) return true;
  return agent.name?.trim().toLowerCase() === 'mambo';
}

export async function findMamboAgent(): Promise<GroveAgent | null> {
  if (typeof window === 'undefined' || !window.grove?.agents?.list) return null;
  try {
    const agents = await window.grove.agents.list();
    return agents.find((a) => isMamboAgent(a)) ?? null;
  } catch {
    return null;
  }
}

function stripReasoning(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
}

function extractJsonObject(cleaned: string): Record<string, unknown> | null {
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function matchFolderByName(
  candidate: string | undefined,
  item: CanvaItem,
  folders: CanvaFolder[]
): string | undefined {
  if (item.folderIds.length > 0 || !candidate?.trim()) return undefined;
  const needle = candidate.trim().toLowerCase();
  return folders.find(
    (f) => f.name.toLowerCase() === needle || f.name.toLowerCase().includes(needle)
  )?.id;
}

export function parseMamboAnalysisResponse(
  rawText: string,
  item: CanvaItem,
  folders: CanvaFolder[]
): CanvaAiSuggestion | null {
  const cleaned = stripReasoning(rawText);
  if (!cleaned) return null;

  const existingLower = new Set(item.tags.map((t) => t.toLowerCase()));
  const obj = extractJsonObject(cleaned);

  if (obj) {
    const rawTags = Array.isArray(obj.tags) ? obj.tags : [];
    const tags = Array.from(
      new Set(
        rawTags
          .map((t) => String(t).trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-'))
          .filter((t) => t.length >= 2 && t.length <= 28 && !existingLower.has(t))
      )
    ).slice(0, 6);

    const description =
      typeof obj.description === 'string' && obj.description.trim().length > 0
        ? obj.description.trim().slice(0, 240)
        : undefined;

    const folderId = matchFolderByName(
      typeof obj.folder === 'string' ? obj.folder : undefined,
      item,
      folders
    );

    if (tags.length > 0 || description || folderId) {
      return {
        tags,
        description,
        folderId,
        analyzedBy: MAMBO_AGENT_NAME,
        analyzedAt: Date.now(),
        status: 'pending',
      };
    }
  }

  // Fallback parser if Mambo replies in concise natural French/English instead of strict JSON
  const hashtags = Array.from(cleaned.matchAll(/#([a-zA-ZÀ-ÿ0-9_-]{2,24})/g))
    .map((m) => m[1].toLowerCase())
    .filter((t) => !existingLower.has(t));

  const fallbackHeuristic = analyzeCanvaItem(item, folders);
  const tags = Array.from(new Set([...hashtags, ...fallbackHeuristic.tags])).slice(0, 5);
  const description = cleaned.replace(/\s+/g, ' ').slice(0, 220);
  const folderMatch = folders.find((f) => cleaned.toLowerCase().includes(f.name.toLowerCase()));

  return {
    tags,
    description,
    folderId: item.folderIds.length === 0 ? folderMatch?.id ?? fallbackHeuristic.folderId : undefined,
    analyzedBy: MAMBO_AGENT_NAME,
    analyzedAt: Date.now(),
    status: 'pending',
  };
}

function buildUserAnalysisPrompt(item: CanvaItem, folders: CanvaFolder[]): string {
  const folderNames = folders.map((f) => f.name).join(', ') || 'none';
  return [
    'Analyse cette référence visuelle et réponds uniquement avec un objet JSON compact (sans markdown) :',
    '{"tags": ["3 à 5 tags courts en minuscules"], "description": "1 phrase concise décrivant le style visuel, la composition ou l\'interface", "folder": "nom du meilleur dossier parmi la liste ou chaîne vide"}',
    '',
    `Titre : ${item.title}`,
    `Type : ${item.kind}`,
    `Dimensions : ${item.width}x${item.height}`,
    `Couleur dominante : ${item.dominantColor}`,
    item.url ? `URL : ${item.url}` : null,
    item.notes ? `Notes : ${item.notes.slice(0, 240)}` : null,
    `Dossiers disponibles : ${folderNames}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function resolveRasterImageDataUrl(item: CanvaItem): Promise<string | null> {
  const candidatePath = item.thumbPath ?? item.assetPath;
  if (candidatePath && typeof window !== 'undefined' && window.grove?.readImageDataUrl) {
    const lower = candidatePath.toLowerCase();
    if (
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png') ||
      lower.endsWith('.webp')
    ) {
      try {
        return await window.grove.readImageDataUrl(candidatePath);
      } catch {
        return null;
      }
    }
  }
  if (item.previewDataUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(item.previewDataUrl)) {
    return item.previewDataUrl;
  }
  return null;
}

/**
 * Analyze a Canva reference item via Mambo (`lfm3-omni`).
 * Leaves Mambo's system prompt completely untouched; reports any session/network
 * error honestly while falling back to local heuristics.
 */
export async function analyzeItemWithMambo(
  item: CanvaItem,
  folders: CanvaFolder[],
  mambo: GroveAgent | null
): Promise<MamboAnalysisOutcome> {
  if (!mambo) {
    return {
      suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
      source: 'Local',
      error: 'Agent Mambo introuvable',
    };
  }
  if (typeof window === 'undefined' || !window.grove?.llama?.startAgentSession) {
    return {
      suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
      source: 'Local',
      error: 'Runtime llama indisponible',
    };
  }

  try {
    const session = await window.grove.llama.startAgentSession(mambo);
    if (!session.ok || !session.port) {
      return {
        suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
        source: 'Local',
        error: session.error || 'Impossible de démarrer Mambo',
      };
    }

    const userText = buildUserAnalysisPrompt(item, folders);
    const imageDataUrl = mambo.mmproj ? await resolveRasterImageDataUrl(item) : null;

    const messages: Array<{ role: string; content: unknown }> = [];
    // Pass Mambo's own system prompt verbatim — NEVER modify or append to it.
    if (mambo.systemPrompt?.trim()) {
      messages.push({ role: 'system', content: mambo.systemPrompt });
    }
    messages.push({
      role: 'user',
      content: imageDataUrl
        ? [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ]
        : userText,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    const response = await fetch(`http://127.0.0.1:${session.port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages,
        stream: false,
        temperature: 0.2,
        max_tokens: 240,
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
        source: 'Local',
        error: `Mambo HTTP ${response.status}`,
      };
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = json.choices?.[0]?.message?.content ?? '';
    const parsed = parseMamboAnalysisResponse(reply, item, folders);
    if (parsed) {
      return { suggestion: parsed, source: 'Mambo' };
    }
    return {
      suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
      source: 'Local',
      error: 'Réponse vide de Mambo',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.debug('[canva] Mambo analysis error', err);
    return {
      suggestion: { ...analyzeCanvaItem(item, folders), analyzedBy: 'Local' },
      source: 'Local',
      error: msg.slice(0, 80),
    };
  }
}
