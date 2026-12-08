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
import {
  applySmartFoldersToItem,
  collectDescendantFolderIds,
  isItemHiddenByLock,
} from '../model/filters';
import type {
  CanvaFolder,
  CanvaItem,
  CanvaLibraryState,
  CanvaNavTarget,
  CanvaSmartFolder,
} from '../model/types';

export type CanvaAiScanScope =
  | { kind: 'all'; label: string }
  | { kind: 'unsorted'; label: string }
  | { kind: 'folder'; folderId: string; label: string }
  | { kind: 'custom'; itemIds: string[]; label: string };

export interface CanvaAiQueueStatus {
  agentName: string;
  mamboAvailable: boolean;
  analyzedCount: number;
  mamboCount: number;
  totalCount: number;
  pendingCount: number;
  remainingCount: number;
  scanScope: CanvaAiScanScope;
  scanLabel: string;
  isRunning: boolean;
  currentItemTitle: string | null;
  lastError: string | null;
  reanalyzeItem: (itemId: string) => Promise<void>;
  reanalyzeAllWithMambo: () => void;
  scanUnsortedWithMambo: () => void;
  scanScopeWithMambo: (
    nav: CanvaNavTarget,
    visibleItems: CanvaItem[],
    label: string
  ) => void;
}

function needsMamboAnalysis(item: CanvaItem): boolean {
  return !item.ai || (item.ai.analyzedBy !== MAMBO_AGENT_NAME && item.ai.analyzedBy !== 'Mambo');
}

function resolveScopeFolderSet(
  scope: CanvaAiScanScope,
  folders: CanvaFolder[],
  includeSubfolders: boolean
): Set<string> | null {
  if (scope.kind !== 'folder') return null;
  return includeSubfolders
    ? collectDescendantFolderIds(folders, scope.folderId)
    : new Set([scope.folderId]);
}

function isInScanScope(
  item: CanvaItem,
  scope: CanvaAiScanScope,
  scopeFolderSet: Set<string> | null,
  customIdSet: Set<string> | null,
  lockedFolderIds?: ReadonlySet<string>
): boolean {
  if (item.trashedAt) return false;
  if (isItemHiddenByLock(item, lockedFolderIds)) return false;
  if (scope.kind === 'unsorted') {
    return item.folderIds.length === 0 && item.kind === 'image';
  }
  if (scope.kind === 'folder') {
    return Boolean(scopeFolderSet && item.folderIds.some((fid) => scopeFolderSet.has(fid)));
  }
  if (scope.kind === 'custom') {
    return Boolean(customIdSet && customIdSet.has(item.id));
  }
  return true;
}

function collectLibraryTags(items: CanvaItem[], smartFolders: CanvaSmartFolder[] = []): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.trashedAt) continue;
    for (const tag of item.tags) {
      const normalized = tag.trim().toLowerCase();
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  for (const sf of smartFolders) {
    for (const tag of sf.rules.tagsAny ?? []) {
      const normalized = tag.trim().toLowerCase();
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);
}

export function useCanvaAiQueue(params: {
  items: CanvaItem[];
  folders: CanvaFolder[];
  smartFolders?: CanvaSmartFolder[];
  includeSubfolders?: boolean;
  lockedFolderIds?: ReadonlySet<string>;
  aiPaused: boolean;
  mutate: (updater: (prev: CanvaLibraryState) => CanvaLibraryState, recordUndo?: boolean) => void;
}): CanvaAiQueueStatus {
  const {
    items,
    folders,
    smartFolders = [],
    includeSubfolders = true,
    lockedFolderIds,
    aiPaused,
    mutate,
  } = params;
  const [mambo, setMambo] = useState<GroveAgent | null>(null);
  const [mamboLoaded, setMamboLoaded] = useState(false);
  const [currentItemTitle, setCurrentItemTitle] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [scanScope, setScanScope] = useState<CanvaAiScanScope>({
    kind: 'unsorted',
    label: 'Unsorted',
  });

  const inFlightRef = useRef(false);
  const scanScopeRef = useRef(scanScope);
  scanScopeRef.current = scanScope;
  const includeSubfoldersRef = useRef(includeSubfolders);
  includeSubfoldersRef.current = includeSubfolders;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const foldersRef = useRef(folders);
  foldersRef.current = folders;
  const smartFoldersRef = useRef(smartFolders);
  smartFoldersRef.current = smartFolders;
  const lockedRef = useRef(lockedFolderIds);
  lockedRef.current = lockedFolderIds;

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

  const scopeFolderSet = useMemo(
    () => resolveScopeFolderSet(scanScope, folders, includeSubfolders),
    [scanScope, folders, includeSubfolders]
  );
  const customIdSet = useMemo(
    () => (scanScope.kind === 'custom' ? new Set(scanScope.itemIds) : null),
    [scanScope]
  );

  const stats = useMemo(() => {
    let analyzed = 0;
    let mamboCount = 0;
    let pending = 0;
    let remaining = 0;
    let total = 0;
    for (const item of items) {
      if (!isInScanScope(item, scanScope, scopeFolderSet, customIdSet, lockedFolderIds)) continue;
      total++;
      if (item.ai) {
        analyzed++;
        if (item.ai.analyzedBy === MAMBO_AGENT_NAME || item.ai.analyzedBy === 'Mambo') {
          mamboCount++;
        }
        if (item.ai.status === 'pending') pending++;
      } else {
        remaining++;
      }
    }
    return {
      analyzedCount: analyzed,
      mamboCount,
      totalCount: total,
      pendingCount: pending,
      remainingCount: remaining,
    };
  }, [items, scanScope, scopeFolderSet, customIdSet, lockedFolderIds]);

  // Process one un-analyzed item sequentially via Mambo when unpaused
  const isInFlight = Boolean(currentItemTitle);
  useEffect(() => {
    if (!mamboLoaded || aiPaused || stats.remainingCount === 0 || isInFlight || inFlightRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      if (inFlightRef.current) return;
      const curScope = scanScopeRef.current;
      const curFolderSet = resolveScopeFolderSet(
        curScope,
        foldersRef.current,
        includeSubfoldersRef.current
      );
      const curCustomSet = curScope.kind === 'custom' ? new Set(curScope.itemIds) : null;
      const nextItem = itemsRef.current.find(
        (i) => isInScanScope(i, curScope, curFolderSet, curCustomSet, lockedRef.current) && !i.ai
      );
      if (!nextItem) return;

      inFlightRef.current = true;
      setCurrentItemTitle(nextItem.title);
      setLastError(null);

      void analyzeItemWithMambo(
        nextItem,
        foldersRef.current,
        mambo,
        collectLibraryTags(itemsRef.current, smartFoldersRef.current)
      )
        .then((outcome) => {
          if (outcome.error) setLastError(outcome.error);
          mutate(
            (prev) => ({
              ...prev,
              items: prev.items.map((i) =>
                i.id === nextItem.id
                  ? applySmartFoldersToItem({ ...i, ai: outcome.suggestion }, prev.smartFolders)
                  : i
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
  }, [mamboLoaded, aiPaused, stats.remainingCount, scanScope, isInFlight, mambo, mutate]);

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
        const outcome = await analyzeItemWithMambo(
          target,
          foldersRef.current,
          agent,
          collectLibraryTags(itemsRef.current, smartFoldersRef.current)
        );
        setLastError(outcome.error ?? null);
        mutate(
          (prev) => ({
            ...prev,
            items: prev.items.map((i) =>
              i.id === itemId
                ? applySmartFoldersToItem({ ...i, ai: outcome.suggestion }, prev.smartFolders)
                : i
            ),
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
    setScanScope({ kind: 'all', label: 'All' });
    mutate(
      (prev) => ({
        ...prev,
        aiPaused: false,
        items: prev.items.map((item) =>
          !item.trashedAt &&
          !isItemHiddenByLock(item, lockedRef.current) &&
          needsMamboAnalysis(item)
            ? { ...item, ai: undefined }
            : item
        ),
      }),
      false
    );
  }, [mutate]);

  const scanScopeWithMambo = useCallback(
    (nav: CanvaNavTarget, visibleItems: CanvaItem[], label: string) => {
      setLastError(null);
      let nextScope: CanvaAiScanScope;
      if (nav.type === 'section' && nav.section === 'all') {
        nextScope = { kind: 'all', label: 'All' };
      } else if (nav.type === 'section' && nav.section === 'uncategorized') {
        nextScope = { kind: 'unsorted', label: 'Unsorted' };
      } else if (nav.type === 'folder') {
        if (lockedRef.current?.has(nav.folderId)) return;
        nextScope = { kind: 'folder', folderId: nav.folderId, label };
      } else {
        nextScope = {
          kind: 'custom',
          itemIds: visibleItems.map((i) => i.id),
          label,
        };
      }
      setScanScope(nextScope);
      const nextFolderSet = resolveScopeFolderSet(
        nextScope,
        foldersRef.current,
        includeSubfoldersRef.current
      );
      const nextCustomSet =
        nextScope.kind === 'custom' ? new Set(nextScope.itemIds) : null;
      mutate(
        (prev) => ({
          ...prev,
          aiPaused: false,
          items: prev.items.map((item) =>
            isInScanScope(item, nextScope, nextFolderSet, nextCustomSet, lockedRef.current) &&
            needsMamboAnalysis(item)
              ? { ...item, ai: undefined }
              : item
          ),
        }),
        false
      );
    },
    [mutate]
  );

  // Scan only unsorted images (not in any folder) without touching sorted items
  const scanUnsortedWithMambo = useCallback(() => {
    scanScopeWithMambo({ type: 'section', section: 'uncategorized' }, [], 'Unsorted');
  }, [scanScopeWithMambo]);

  return {
    agentName: mambo?.name ?? MAMBO_AGENT_NAME,
    mamboAvailable: Boolean(mambo),
    ...stats,
    scanScope,
    scanLabel: scanScope.label,
    isRunning: Boolean(currentItemTitle) || (!aiPaused && stats.remainingCount > 0),
    currentItemTitle,
    lastError,
    reanalyzeItem,
    reanalyzeAllWithMambo,
    scanUnsortedWithMambo,
    scanScopeWithMambo,
  };
}
