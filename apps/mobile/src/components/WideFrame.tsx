import type { ReactNode } from 'react';

/**
 * Ce qui entoure les écrans : rien sur iPhone et Android. Dans un navigateur,
 * `WideFrame.web.tsx` y pose la navigation d'ordinateur (chantier 51, D12).
 */
export function WideFrame({ children }: { children: ReactNode }) {
  return children;
}
