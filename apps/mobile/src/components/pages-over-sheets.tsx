import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

/**
 * Android et le web ouvrent une page par-dessus une feuille comme n'importe
 * quelle page : rien à changer. Seul l'iPhone la posait en carte, cf.
 * `pages-over-sheets.ios.tsx`.
 *
 * Ce fichier garde l'extension `.tsx` de l'autre : Metro essaie `.ts` avant
 * `.ios.tsx`, et l'iPhone prendrait celui-ci sans rien dire.
 */
export const pagesOverSheets: ComponentProps<typeof Stack>['layout'] = undefined;
