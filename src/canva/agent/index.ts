/**
 * CanvaAgentExtension — connects Mambo (`lfm3-omni`) to the live Canva 2.0
 * Visual Reference Library & Moodboards.
 *
 * IMPORTANT: Deliberately does NOT hook `onBeforeChatGenerate` so Mambo's
 * system prompt is never modified or augmented.
 */

import type { GroveExtension } from "../../types";
import { CANVA_FILE_CONTEXT_ACTIONS } from '../fileActions';
import { CANVA_BROWSER_ACTIONS } from '../browserActions';
import { canvaTools, setCanvaSnapshotProvider } from './canvaTools';
import { isMamboAgent, MAMBO_AGENT_NAME } from '../model/mamboAnalyzer';
import type { CanvaLibraryState } from '../model/types';

let snapshotAccessor: (() => CanvaLibraryState | null) | null = null;

export function installCanvaExtensionBridge(accessor: (() => CanvaLibraryState | null) | null): void {
  snapshotAccessor = accessor;
  setCanvaSnapshotProvider(accessor);
}

export function getCurrentCanvaSnapshot(): CanvaLibraryState | null {
  return snapshotAccessor ? snapshotAccessor() : null;
}

export const CanvaAgentExtension: GroveExtension = {
  id: 'canva-mambo',
  version: '2.0.0',
  capabilities: ['register_agent_tools'],
  fileContextActions: CANVA_FILE_CONTEXT_ACTIONS,
  browserActions: CANVA_BROWSER_ACTIONS,

  onStartup() {
    // Bridge installed lazily when CanvaView mounts.
  },

  async executeToolFallback(name, args, agent, requestId) {
    if (!name.startsWith('canva_')) return undefined;
    if (!isMamboAgent(agent)) {
      return `The "${name}" tool is only available to ${MAMBO_AGENT_NAME} (you are "${agent?.name ?? agent?.id ?? 'none'}").`;
    }
    const def = canvaTools.find((t) => t.name === name);
    if (!def) return `Unknown Canva tool: ${name}`;
    return def.execute(args ?? {}, {
      settings: {} as never,
      agent,
      requestId,
      customTools: [],
      delegationDepth: 0,
    });
  },
};
