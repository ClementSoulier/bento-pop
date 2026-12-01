/**
 * Plafonds de la police système, et ce qu'il faut pour qu'ils tiennent.
 *
 * Aucun import de `react-native` : les règles du design (`bento-rules.ts`) et
 * le test des plafonds lisent ce module sous `node:test`.
 */

/*
 * Les plafonds de la police système (chantier 30, D1 et D8,
 * `docs/UX-30-SOCLE-DESIGN-SYSTEM.md` §4.3), que les textes du design system v2
 * emploient par `src/design/type.ts`. Tout texte de l'app en porte un, ou fige
 * sa police : c'est ce que vérifie `font-scaling.test.ts`, sur tous les
 * fichiers.
 *
 * Sans plafond, à la plus grande taille d'accessibilité d'iOS, l'accueil d'un
 * iPhone 17 Pro poussait son bouton hors de l'écran, sans défilement pour le
 * rattraper : on ne pouvait plus s'inscrire (chantier 11). Les plafonds des
 * écrans d'avant, 1,4 pour la lecture et 1,2 pour les boutons et les titres en
 * Extenda, sont partis avec leurs derniers textes, du 31 au 34 (D11 du 34).
 */

/** Lecture : le texte courant et les titres, jusqu'à 200 % ; ils passent à la ligne. */
export const READING_MAX_FONT_MULTIPLIER = 2;

/** Action : les libellés de boutons, jusqu'à 200 % ; le bouton passe à la ligne dès 130 %. */
export const ACTION_MAX_FONT_MULTIPLIER = 2;

/**
 * Fixe : les titres de cases, les titres en Extenda et les libellés d'onglets,
 * posés dans une hauteur qu'ils ne décident pas. Le design arrête les cases à
 * 130 % ; la règle vaut pour les deux autres, pour la même raison.
 */
export const FIXED_MAX_FONT_MULTIPLIER = 1.3;

/**
 * Facteur de police qu'un texte applique lui-même : la taille système,
 * plafonnée.
 *
 * `maxFontSizeMultiplier` suffit à un texte dont seule la taille compte. Il ne
 * suffit pas dès que la hauteur de ligne compte, sur Android, pour deux
 * raisons mesurées sur l'émulateur Pixel 8 à la taille 2,0 (chantier 7,
 * lot 3) :
 *
 * - React Native 0.86 plafonne la police mais pas `lineHeight`, converti par
 *   `toPixelFromSP(value)` sans plafond dans `TextAttributeProps.kt`. Les lignes
 *   d'un titre de case s'y écartaient jusqu'à l'étiquette, et l'en-tête de la
 *   page publique dépassait le modèle de 8,6 dp ;
 * - la conversion suit la courbe non linéaire d'Android 14 : 24 y devient 36,
 *   16 devient 28. Diviser la valeur posée par la taille système ne rattrape
 *   donc que les petites : le pseudo restait à 28,95 dp pour 33,6.
 *
 * Ces textes passent `allowFontScaling={false}` et multiplient eux-mêmes leur
 * taille et leur hauteur de ligne par ce facteur, le même que celui du modèle :
 * le rendu est celui du calcul, sur les deux plateformes.
 */
export function fontScaleFor(fontScale: number, maxFontSizeMultiplier: number): number {
  // Une valeur absurde se lit comme la taille par défaut.
  if (!Number.isFinite(fontScale) || fontScale <= 0) return 1;
  return Math.min(fontScale, maxFontSizeMultiplier);
}

/**
 * Taille et hauteur de ligne d'un texte qui applique lui-même la police système,
 * plafonnée : à poser avec `allowFontScaling={false}`, cf. `fontScaleFor`.
 */
export function scaledType(
  fontScale: number,
  maxFontSizeMultiplier: number,
  fontSize: number,
  lineHeight: number,
): { fontSize: number; lineHeight: number } {
  const scale = fontScaleFor(fontScale, maxFontSizeMultiplier);
  return { fontSize: fontSize * scale, lineHeight: lineHeight * scale };
}
