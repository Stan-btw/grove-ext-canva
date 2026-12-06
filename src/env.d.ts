/// <reference types="vite/client" />

declare module '@grove/ui' {
  import type { ComponentType, ReactNode } from 'react';
  export const WindowFrame: ComponentType<Record<string, unknown>>;
  export const Button: ComponentType<Record<string, unknown>>;
  export function useI18n(): { locale: string; t: (key: string) => string };
  export function cn(...inputs: unknown[]): string;
}

interface Window {
  grove?: any;
}
