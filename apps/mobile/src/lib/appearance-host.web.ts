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
