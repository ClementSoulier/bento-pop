import { isCollectionNativeVersion } from './collection';

/**
 * L'apparence de l'app, chantier 55 (`docs/UX-55-THEME-SOMBRE.md`) : comme le
 * téléphone, claire ou sombre. Un choix de l'appareil, pas du compte (D5).
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */
export type AppearanceChoice = 'system' | 'light' | 'dark';

/** Dans l'ordre des Réglages (D4). */
export const APPEARANCE_CHOICES = ['system', 'light', 'dark'] as const;

/** Sans choix, ou avec une valeur inconnue, l'app suit le téléphone (D2). */
export function parseAppearance(raw: string | null | undefined): AppearanceChoice {
  return APPEARANCE_CHOICES.find((choice) => choice === raw) ?? 'system';
}

/**
 * Le thème sombre arrive avec la 2.5 (D1) : suivre le téléphone est un réglage
 * de la build. Une 2.0.0 qui reçoit ce code par une mise à jour à distance
 * reste claire. `anyVersion` : un navigateur, ou une app de développement.
 */
export function isDarkAvailable({
  nativeVersion,
  anyVersion,
}: {
  nativeVersion: string | null | undefined;
  anyVersion: boolean;
}): boolean {
  return anyVersion || isCollectionNativeVersion(nativeVersion);
}

/** Le thème à peindre. `system` est celui du téléphone, parfois inconnu : alors le clair. */
export function appScheme({
  choice,
  system,
  available,
}: {
  choice: AppearanceChoice;
  system: string | null | undefined;
  available: boolean;
}): 'light' | 'dark' {
  if (!available) return 'light';
  const wanted = choice === 'system' ? system : choice;
  return wanted === 'dark' ? 'dark' : 'light';
}
