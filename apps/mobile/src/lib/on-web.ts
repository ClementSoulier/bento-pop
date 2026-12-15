import { Platform } from 'react-native';

/**
 * L'app tourne dans un navigateur, chantier 51 (`docs/UX-51-VERSION-WEB.md`).
 * iPhone et Android n'en voient rien : chaque branche leur laisse leur valeur
 * d'avant.
 */
export const ON_WEB = Platform.OS === 'web';

/** Une phrase dite autrement dans un navigateur : ni téléphone, ni réinstallation. */
export function webOr<T>(web: T, phone: T): T {
  return ON_WEB ? web : phone;
}
