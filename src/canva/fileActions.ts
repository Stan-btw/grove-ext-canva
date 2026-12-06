import type {
  FileContextAction,
  FileContextActionContext,
  FileContextActionEntry,
} from "../types";
import { emitIfExtensionWindowOpen } from '../ui/windowHandoff';

function getImageEntries(ctx: FileContextActionContext): FileContextActionEntry[] {
  const list = ctx.entries.length > 0 ? ctx.entries : ctx.entry ? [ctx.entry] : [];
  return list.filter((e) => !e.isDirectory && e.kind === 'image');
}

async function sendImagesToCanva(ctx: FileContextActionContext): Promise<void> {
  const images = getImageEntries(ctx);
  if (images.length === 0) return;
  if (!window.grove?.canva?.openWindow) {
    ctx.notify('Canva indisponible dans cet environnement.');
    return;
  }

  const paths = images.map((e) => e.path);
  const tagsByPath: Record<string, string[]> = {};
  for (const img of images) {
    const names = (img.tags ?? []).map((t) => t.name).filter(Boolean);
    if (names.length > 0) tagsByPath[img.path] = names;
  }

  try {
    const alreadyOpen = await emitIfExtensionWindowOpen('canva', 'grove://canva-import-paths', {
      paths,
      tagsByPath,
    });
    await window.grove.canva.openWindow(alreadyOpen ? undefined : { importPaths: paths });
    ctx.notify(
      images.length === 1
        ? `« ${images[0].name} » envoyé vers Canva`
        : `${images.length} images envoyées vers Canva`
    );
  } catch (err) {
    ctx.notify(`Envoi vers Canva impossible : ${String(err)}`);
  }
}

export const CANVA_FILE_CONTEXT_ACTIONS: FileContextAction[] = [
  {
    id: 'canva.send-image',
    extensionId: 'canva',
    label: (ctx) => {
      const count = getImageEntries(ctx).length;
      return count > 1 ? `Envoyer ${count} images vers Canva` : 'Envoyer vers Canva';
    },
    description: 'Importer dans votre bibliothèque visuelle Canva',
    icon: 'canva',
    group: 'send',
    priority: 10,
    match: { target: 'file', kinds: ['image'] },
    isAvailable: () => typeof window !== 'undefined' && Boolean(window.grove?.canva?.openWindow),
    run: sendImagesToCanva,
  },
];
