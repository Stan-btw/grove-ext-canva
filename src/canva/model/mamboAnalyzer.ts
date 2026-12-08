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

export const CANVA_AGENT_ID = 'canva-agent';
export const MAMBO_AGENT_ID = 'lfm3-omni';
export const MAMBO_AGENT_NAME = 'Canva';

export interface MamboAnalysisOutcome {
  suggestion: CanvaAiSuggestion;
  source: 'Mambo' | 'Local';
  error?: string;
}

export function isMamboAgent(agent: Pick<GroveAgent, 'id' | 'name'> | null | undefined): boolean {
  if (!agent) return false;
  if (agent.id === CANVA_AGENT_ID || agent.id === MAMBO_AGENT_ID) return true;
  const name = agent.name?.trim().toLowerCase();
  return name === 'canva' || name === 'mambo';
}

export async function findMamboAgent(): Promise<GroveAgent | null> {
  if (typeof window === 'undefined' || !window.grove?.agents?.list) return null;
  try {
    const agents = await window.grove.agents.list();
    return (
      agents.find((a) => a.id === CANVA_AGENT_ID && Boolean(a.mmproj)) ??
      agents.find((a) => a.id === MAMBO_AGENT_ID) ??
      agents.find((a) => isMamboAgent(a)) ??
      null
    );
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

const REFUSAL_PATTERN =
  /\b(i cannot|i can't|i'm sorry|sorry, i|as an ai|cannot assist|cannot fulfill|against my guidelines|inappropriate|explicit content|sexual content|je ne peux pas|je suis désolé|contenu explicite|contenu inapproprié)\b/i;

export function parseMamboAnalysisResponse(
  rawText: string,
  _item: CanvaItem,
  _folders: CanvaFolder[],
  _allowedVocab?: ReadonlySet<string>
): CanvaAiSuggestion | null {
  const cleaned = stripReasoning(rawText);
  if (!cleaned) return null;

  const obj = extractJsonObject(cleaned);

  if (obj) {
    const description =
      typeof obj.description === 'string' &&
      obj.description.trim().length > 0 &&
      !REFUSAL_PATTERN.test(obj.description)
        ? obj.description.trim().slice(0, 240)
        : undefined;

    if (description) {
      return {
        tags: [],
        description,
        folderId: undefined,
        analyzedBy: MAMBO_AGENT_NAME,
        analyzedAt: Date.now(),
        status: 'accepted',
      };
    }
  }

  // If Mambo refused without returning usable JSON, let the caller fall back cleanly
  // instead of saving a refusal message as the item description.
  if (REFUSAL_PATTERN.test(cleaned)) {
    return null;
  }

  // If Mambo returned truncated/malformed JSON, never save raw JSON into description.
  if (cleaned.trimStart().startsWith('{') || cleaned.trimStart().startsWith('[')) {
    return null;
  }

  // Fallback parser if Mambo replies in concise natural French/English instead of strict JSON
  const description = cleaned.replace(/\s+/g, ' ').slice(0, 240);

  return {
    tags: [],
    description,
    folderId: undefined,
    analyzedBy: MAMBO_AGENT_NAME,
    analyzedAt: Date.now(),
    status: 'accepted',
  };
}

function buildUserAnalysisPrompt(item: CanvaItem): string {
  return [
    'You are cataloging a private visual reference library (art, design, photography, anatomy, character, UI, memes).',
    'Look carefully at the image first, then reply ONLY with a single compact JSON object (no markdown, no extra text):',
    '{"description": "1 concise, factual English sentence describing what is actually visible (subject, pose, medium, style, setting)"}',
    '',
    `Title: ${item.title}`,
    `Kind: ${item.kind}`,
    `Dimensions: ${item.width}x${item.height}`,
    `Dominant color: ${item.dominantColor}`,
    item.url ? `URL: ${item.url}` : null,
    item.notes ? `Notes: ${item.notes.slice(0, 240)}` : null,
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
  mambo: GroveAgent | null,
  _libraryTags: string[] = []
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

    const userText = buildUserAnalysisPrompt(item);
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
        temperature: 0.25,
        max_tokens: 400,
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
