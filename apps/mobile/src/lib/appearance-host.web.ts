import { useSyncExternalStore } from 'react';
import { THEMES, type Scheme } from '@/design';
import type { AppearanceChoice } from '@/lib/appearance';

/** Un navigateur n'a rien à changer de son côté : la page suit l'app, cf. `paintPage`. */
export function tellPhone(_choice: AppearanceChoice): void {}

/**
 * Le fond de la page, ses barres de défilement et le contour du clavier
 * (`public/index.html`, `data-theme`), et la barre d'adresse d'un téléphone :
 * le jaune de la marque en clair, comme avant, le noir des écrans en sombre.
 */
export function paintPage(scheme: Scheme): void {
  document.documentElement.dataset.theme = scheme;
  const { colors } = THEMES[scheme];
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', scheme === 'dark' ? colors['bg-app'] : colors['bg-brand']);
}

const night = window.matchMedia('(prefers-color-scheme: dark)');

function subscribe(changed: () => void): () => void {
  night.addEventListener('change', changed);
  return () => night.removeEventListener('change', changed);
}

/**
 * Le thème de l'appareil. Pas le `useColorScheme` de `react-native-web` : il se
 * réabonne à chaque rendu, et le premier prévenu désabonne les suivants pendant
 * l'annonce. La barre d'état passait devant, et l'app gardait l'ancien thème
 * jusqu'au rechargement.
 */
export function useSystemScheme(): string | null | undefined {
  return useSyncExternalStore(subscribe, () => (night.matches ? 'dark' : 'light'));
}
