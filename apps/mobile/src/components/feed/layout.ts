import { PLATE_MAX } from './plate-max';

/**
 * La largeur d'un post de La table au design (chantier 33). Pur, donc testable
 * dans node.
 *
 * Elle se calcule sur la **largeur** de la fenêtre, parce qu'un fil défile
 * verticalement : la largeur est la seule contrainte.
 */

/** La marge d'écran du design, 16 de chaque côté : le plateau de `t01` fait 370 sur 402. */
export const TABLE_MARGIN = 16;

/**
 * Au-delà, sur tablette, le plateau s'étalerait jusqu'à des cases plus grandes
 * que l'écran d'un téléphone, et le fil perdrait son unité.
 */
export const MAX_PLATE_WIDTH = PLATE_MAX;

/**
 * Plancher défensif. `useWindowDimensions` peut rendre 0 sur la toute
 * première image de certaines plateformes, ce qui produirait une largeur
 * négative.
 */
export const MIN_PLATE_WIDTH = 240;

/**
 * La largeur du plateau d'un post : l'écran moins ses deux marges, comme `t01`,
 * plafonnée sur tablette, et jamais sous son plancher.
 */
export function tablePlateWidth(windowWidth: number): number {
  return Math.max(MIN_PLATE_WIDTH, Math.min(windowWidth - TABLE_MARGIN * 2, MAX_PLATE_WIDTH));
}

/**
 * La marge de chaque côté d'un post : 16, davantage sur tablette, pour le
 * centrer.
 *
 * **C'est une marge, pas une largeur plus un `alignSelf`.** Le fil d'avant
 * posait `width` et `alignSelf: 'center'` sur le post : ça se rendait sur
 * `react-native-web`, et pas du tout sur iOS, où la boîte touchait les deux
 * bords (vérifié en build Release). Une marge se soustrait de l'espace
 * disponible avant l'étirement : le résultat ne dépend plus de la façon dont
 * le parent aligne ses enfants. Plancher à 0 : sous `MIN_PLATE_WIDTH`, le
 * calcul brut donnerait une marge négative, donc un débordement.
 */
export function tableSideInset(windowWidth: number): number {
  return Math.max(0, (windowWidth - tablePlateWidth(windowWidth)) / 2);
}
