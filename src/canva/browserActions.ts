import type { BrowserAction, BrowserActionContext } from "../types";
import { emitIfExtensionWindowOpen } from '../ui/windowHandoff';

async function sendUrlToCanva(url: string, ctx: BrowserActionContext, kindLabel: string): Promise<void> {
  if (!window.grove?.canva?.openWindow) {
    ctx.notify('Canva indisponible dans cet environnement.');
    return;
  }
  try {
    const alreadyOpen = await emitIfExtensionWindowOpen('canva', 'grove://canva-import-url', {
      url,
    });
    await window.grove.canva.openWindow(alreadyOpen ? undefined : { importUrl: url });
    ctx.notify(`${kindLabel} envoyé vers Canva`);
  } catch (err) {
    ctx.notify(`Envoi vers Canva impossible : ${String(err)}`);
  }
}

const isCanvaAvailable = () =>
  typeof window !== 'undefined' && Boolean(window.grove?.canva?.openWindow);

export const CANVA_BROWSER_ACTIONS: BrowserAction[] = [
  {
    id: 'canva.clip-image',
    extensionId: 'canva',
    label: 'Envoyer l’image vers Canva',
    description: 'Importer cette image web dans votre bibliothèque Canva',
    icon: 'canva',
    surfaces: ['page-menu'],
    priority: 15,
    match: { targets: ['image'] },
    isAvailable: isCanvaAvailable,
    run: (ctx) => {
      if (!ctx.imageUrl) return;
      return sendUrlToCanva(ctx.imageUrl, ctx, 'Image');
    },
  },
  {
    id: 'canva.clip-page',
    extensionId: 'canva',
    label: 'Clipper dans Canva',
    description: 'Enregistrer cette page comme référence visuelle dans Canva',
    icon: 'canva',
    surfaces: ['page-menu', 'tab-menu'],
    priority: 25,
    match: { targets: ['page'] },
    isAvailable: isCanvaAvailable,
    run: (ctx) => sendUrlToCanva(ctx.url, ctx, 'Lien'),
  },
];
