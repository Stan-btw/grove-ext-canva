/**
 * Lightweight in-memory tracker for internal Canva item drags.
 * Avoids WKWebView `dataTransfer.types` quirks during `dragover` so internal
 * drags never trigger the external file-import overlay and always drop cleanly
 * onto sidebar folders.
 */

let activeDraggedItemId: string | null = null;

export function setActiveDraggedItemId(id: string | null): void {
  activeDraggedItemId = id;
}

export function getActiveDraggedItemId(): string | null {
  return activeDraggedItemId;
}
