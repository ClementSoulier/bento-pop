import { Appearance, useColorScheme } from 'react-native';
import type { Scheme } from '@/design';
import type { AppearanceChoice } from '@/lib/appearance';

/**
 * Ce que l'app ne dessine pas elle-même, chantier 55 : sur iPhone et Android, le
 * clavier, les alertes et la feuille de partage ; dans un navigateur, la page
 * autour de l'app (`appearance-host.web.ts`).
 */

/** Le téléphone dessine ses propres pièces comme l'app. `unspecified` lui rend la main. */
export function tellPhone(choice: AppearanceChoice): void {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

/** Rien dans l'app : ses écrans couvrent tout. */
export function paintPage(_scheme: Scheme): void {}

/** Le thème du téléphone, qui redessine l'app quand il change. */
export function useSystemScheme(): string | null | undefined {
  return useColorScheme();
}
