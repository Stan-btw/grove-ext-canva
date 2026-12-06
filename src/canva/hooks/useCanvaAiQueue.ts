/**
 * Background AI Analysis queue for Canva 2.0 powered by Mambo (`lfm3-omni`).
 *
 * Runs sequentially without ever modifying Mambo's system prompt, exposes live
 * progress (`currentItemTitle`, `lastError`, `mamboCount`), and lets the user
 * trigger Mambo on a single card or across all items not yet analyzed by Mambo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GroveAgent } from "../../types";
import { analyzeItemWithMambo, findMamboAgent, MAMBO_AGENT_NAME } from '../model/mamboAnalyzer';
import type { CanvaFolder, CanvaItem, CanvaLibraryState } from '../model/types';

export interface CanvaAiQueueStatus {
  agentName: string;
  mamboAvailable: boolean;
  analyzedCount: number;
  mamboCount: number;
  totalCount: number;
  pendingCount: number;
  remainingCount: number;
  isRunning: boolean;
  currentItemTitle: string | null;
  lastError: string | null;
  reanalyzeItem: (itemId: string) => Promise<void>;
  reanalyzeAllWithMambo: () => void;
}

function needsMamboAnalysis(item: CanvaItem): boolean {
  return !item.ai || item.ai.analyzedBy !== MAMBO_AGENT_NAME;
}

export function useCanvaAiQueue(params: {
  items: CanvaItem[];
  folders: CanvaFolder[];
  aiPaused: boolean;
  mutate: (updater: (prev: CanvaLibraryState) => CanvaLibraryState, recordUndo?: boolean) => void;
}): CanvaAiQueueStatus {
  const { items, folders, aiPaused, mutate } = params;
  const [mambo, setMambo] = useState<GroveAgent | null>(null);
  const [mamboLoaded, setMamboLoaded] = useState(false);
  const [currentItemTitle, setCurrentItemTitle] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const foldersRef = useRef(folders);
  foldersRef.current = folders;

  useEffect(() => {
    let active = true;
    findMamboAgent().then((found) => {
      if (!active) return;
      setMambo(found);
      setMamboLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let analyzed = 0;
    let mamboCount = 0;
    let pending = 0;
    let remaining = 0;
    for (const item of items) {
      if (item.ai) {
        analyzed++;
        if (item.ai.analyzedBy === MAMBO_AGENT_NAME) mamboCount++;
        if (item.ai.status === 'pending') pending++;
      } else {
        remaining++;
      }
    }
    return {
      analyzedCount: analyzed,
      mamboCount,
      totalCount: items.length,
      pendingCount: pending,
      remainingCount: remaining,
    };
  }, [items]);

  // Process one un-analyzed item sequentially via Mambo when unpaused
  useEffect(() => {
    if (!mamboLoaded || aiPaused || stats.remainingCount === 0 || inFlightRef.current) return;

    const timer = setTimeout(() => {
      if (inFlightRef.current) return;
      const nextItem = itemsRef.current.find((i) => !i.ai);
      if (!nextItem) return;

      inFlightRef.current = true;
      setCurrentItemTitle(nextItem.title);
      setLastError(null);

      void analyzeItemWithMambo(nextItem, foldersRef.current, mambo)
        .then((outcome) => {
          if (outcome.error) setLastError(outcome.error);
          mutate(
            (prev) => ({
              ...prev,
              items: prev.items.map((i) =>
                i.id === nextItem.id ? { ...i, ai: outcome.suggestion } : i
              ),
            }),
            false
          );
        })
        .finally(() => {
          inFlightRef.current = false;
          setCurrentItemTitle(null);
        });
    }, 600);

    return () => clearTimeout(timer);
  }, [mamboLoaded, aiPaused, stats.remainingCount, mambo, mutate]);

  const reanalyzeItem = useCallback(
    async (itemId: string) => {
      const target = itemsRef.current.find((i) => i.id === itemId);
      if (!target || inFlightRef.current) return;
      inFlightRef.current = true;
      setCurrentItemTitle(target.title);
      setLastError(null);
      try {
        const agent = mambo ?? (await findMamboAgent());
        if (agent && !mambo) setMambo(agent);
        const outcome = await analyzeItemWithMambo(target, foldersRef.current, agent);
        setLastError(outcome.error ?? null);
        mutate(
          (prev) => ({
            ...prev,
            items: prev.items.map((i) => (i.id === itemId ? { ...i, ai: outcome.suggestion } : i)),
          }),
          false
        );
      } finally {
        inFlightRef.current = false;
        setCurrentItemTitle(null);
      }
    },
    [mambo, mutate]
  );

  // Clear non-Mambo (old heuristic) AI results and unpause so Mambo processes them live
  const reanalyzeAllWithMambo = useCallback(() => {
    setLastError(null);
    mutate(
      (prev) => ({
        ...prev,
        aiPaused: false,
        items: prev.items.map((item) =>
          needsMamboAnalysis(item) ? { ...item, ai: undefined } : item
        ),
      }),
      false
    );
  }, [mutate]);

  return {
    agentName: mambo?.name ?? MAMBO_AGENT_NAME,
    mamboAvailable: Boolean(mambo),
    ...stats,
    isRunning: Boolean(currentItemTitle) || (!aiPaused && stats.remainingCount > 0),
    currentItemTitle,
    lastError,
    reanalyzeItem,
    reanalyzeAllWithMambo,
  };
}
