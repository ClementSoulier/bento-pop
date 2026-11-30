import { textStyle } from '@/design/type';

/**
 * Hauteur du bandeau « Pas de connexion », sous la barre d'état.
 *
 * Le bandeau est posé en absolu au-dessus de tous les écrans. Mesuré au
 * chantier 11 sur l'émulateur Pixel 8, en mode avion : il recouvrait le bouton
 * retour de la page publique, dont il ne laissait que 5 dp, « Options », et le
 * logo du composer. Les écrans descendent donc leur contenu de cette hauteur
 * quand l'appareil est hors ligne, cf. `useOfflineInset`, et les modèles de mise
 * en page la comptent : la boîte du bento ne passe pas sous les boutons parce
 * qu'un bandeau est apparu.
 *
 * Depuis le chantier 33 (D9), c'est le `Banner` « offline » du design : une bande
 * d'encre de 36 au moins, sa ligne en `subhead` entre deux marges de 6, qui
 * grandit avec le texte du système. Il pousse l'écran, `t07`.
 *
 * Aucun import de `react-native` : testé sous `node:test`.
 */

/** Marge verticale du bandeau, de chaque côté de sa ligne. */
export const OFFLINE_BANNER_PADDING = 6;

/** Sa hauteur minimale, celle du `Banner` du design. */
export const OFFLINE_BANNER_MIN_HEIGHT = 36;

export function offlineBannerHeight(fontScale: number): number {
  return Math.max(
    OFFLINE_BANNER_MIN_HEIGHT,
    OFFLINE_BANNER_PADDING * 2 + textStyle('subhead', fontScale, 500).lineHeight,
  );
}
