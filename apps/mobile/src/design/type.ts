/**
 * Les 22 styles de texte du design system v2, et ce que la taille du système
 * leur permet (chantier 30, D1 et D8, `docs/UX-30-SOCLE-DESIGN-SYSTEM.md`
 * §4.3).
 *
 * Aucun import de `react-native` : les tests lisent ce module sous
 * `node:test`.
 */
import {
  ACTION_MAX_FONT_MULTIPLIER,
  FIXED_MAX_FONT_MULTIPLIER,
  READING_MAX_FONT_MULTIPLIER,
  scaledType,
} from '@/components/bento/font-scaling';
import { GASOEK_CAP_MATCH } from '@/components/bento/gasoek-metrics';
import { type as TYPE } from './tokens';

export type TextVariant = keyof typeof TYPE;

/**
 * Lecture et action grandissent jusqu'à 200 % ; le fixe s'arrête à 130 %, posé
 * dans une hauteur qu'il ne décide pas : la case, le moment de marque, la barre
 * d'onglets.
 */
export type TextCategory = 'lecture' | 'action' | 'fixe';

export function categoryOf(variant: TextVariant): TextCategory {
  const { family } = TYPE[variant];
  if (family === 'display' || family === 'tile' || variant === 'tab-label') return 'fixe';
  if (variant.startsWith('label-')) return 'action';
  return 'lecture';
}

export const CATEGORY_MAX_FONT_MULTIPLIER: Record<TextCategory, number> = {
  lecture: READING_MAX_FONT_MULTIPLIER,
  action: ACTION_MAX_FONT_MULTIPLIER,
  fixe: FIXED_MAX_FONT_MULTIPLIER,
};

/** Dès 130 %, un bouton passe à la ligne plutôt que de couper son libellé. */
export const WRAP_FONT_SCALE = 1.3;

/**
 * La part de sa taille que garde la police d'affiche. Gasoek One a remplacé
 * Extenda le 1er décembre 2026 (tâche 12 ter), que sa licence de bureau ne
 * laissait pas embarquer dans l'app. Les tailles du design, dessinées en
 * Extenda, restent celles des styles ; or les capitales de Gasoek One montent à
 * 0,77 em, celles d'Extenda à 0,664 (1 360 sur 2 048). Rendue à 0,862 de sa
 * taille, elle garde la hauteur de capitales du design, son interligne et sa
 * place, et elle y est 10 % plus étroite qu'Extenda.
 */
export const DISPLAY_CAP_MATCH = GASOEK_CAP_MATCH;

/**
 * Le texte du système atteint-il 130 % ? Android donne sa taille en flottant
 * simple : son 1,3 arrive en 1,2999999523, qu'une comparaison exacte laissait
 * sous le seuil, relevé au Pixel 8 au lot 4. On compare au centième.
 */
export function reachesWrapScale(fontScale: number): boolean {
  return Math.round(fontScale * 100) >= Math.round(WRAP_FONT_SCALE * 100);
}

/**
 * La taille et la hauteur de ligne d'un texte que le guide ne nomme pas (le pseudo
 * d'un post en 16/20, le nom d'une ligne de compte en 14/19), qui grandissent avec
 * la taille du système comme leur style voisin, au même plafond. À poser par-dessus
 * ce style, dont elles gardent la police et la graisse.
 */
export function resizedTextStyle(
  variant: TextVariant,
  fontScale: number,
  fontSize: number,
  lineHeight: number,
): { fontSize: number; lineHeight: number } {
  const cap = CATEGORY_MAX_FONT_MULTIPLIER[categoryOf(variant)];
  return scaledType(fontScale, cap, fontSize, lineHeight);
}

/**
 * La part de sa taille que garde une affiche dont le mot le plus long, mesuré
 * à la taille du style, ne tiendrait pas dans sa largeur (D24) : juste assez
 * pour qu'il tienne, au millième en dessous, jamais plus que sa taille.
 */
export function displayFit(width: number, widest: number): number {
  if (width <= 0 || widest <= width) return 1;
  return Math.floor(((width - 1) / widest) * 1000) / 1000;
}

/**
 * Ce que tout texte ôte à sa hauteur de ligne sous iOS (D46 du chantier 37,
 * étendue à toute l'app le 05/12/2026). Yoga arrondit chaque bord d'un cadre
 * au pixel puis le range en flottant simple : un tiers de point ne s'y écrit
 * pas exactement, et quand le haut d'un texte et son bas tombent de part et
 * d'autre de 2 048, 4 096, 8 192 ou 16 384 points (depuis le haut de la
 * fenêtre, contenu défilé compris), son cadre sort plus bas que sa mesure de
 * 0,00012 à 0,001 point. iOS n'y pose plus sa dernière ligne, qu'il colle,
 * coupée, au bout de l'avant-dernière (ou finit en « … »). Seuls les écrans 3x
 * sont touchés, dès 100 % : un titre du fil, des cases d'un bento, un
 * paragraphe d'article. Un centième de moins par ligne rend la marge ; la
 * mesure, arrondie au pixel au-dessus, ne bouge pas jusqu'à 33 lignes.
 */
export const DEEP_TEXT_LINE_SLACK = 0.01;

/**
 * La hauteur de ligne qu'un texte reçoit vraiment : sous iOS, la sienne (celle
 * de son style ou celle que l'appelant impose) moins `DEEP_TEXT_LINE_SLACK` ;
 * `null` ailleurs, ou sans hauteur de ligne. Posée par le `Text` du design
 * sur tous les textes de l'app.
 */
export function lineSlackStyle(lineHeight: unknown, os: string): { lineHeight: number } | null {
  if (os !== 'ios' || typeof lineHeight !== 'number' || lineHeight <= 1) return null;
  return { lineHeight: lineHeight - DEEP_TEXT_LINE_SLACK };
}

/**
 * Les mots d'un texte tels qu'une ligne peut les couper : aux espaces, pas aux
 * insécables, qui collent « Thermomètre » à son deux-points.
 */
export function breakableWords(...texts: (string | null | undefined)[]): string[] {
  return texts.flatMap((text) => (text ?? '').split(/[ \t\n\r]+/)).filter(Boolean);
}

/**
 * La taille d'un style rapetissé de `fit` (`displayFit`), sa hauteur de ligne
 * et son approche avec elle ; `null` quand il garde sa taille.
 */
export function fittedTextStyle(
  variant: TextVariant,
  fontScale: number,
  fit: number,
): { fontSize: number; lineHeight: number; letterSpacing?: number } | null {
  if (fit >= 1) return null;
  const base = textStyle(variant, fontScale);
  return {
    fontSize: base.fontSize * fit,
    lineHeight: base.lineHeight * fit,
    ...(base.letterSpacing ? { letterSpacing: base.letterSpacing * fit } : {}),
  };
}

/**
 * La police de chaque rôle, une famille par graisse : Android ne choisit pas
 * une graisse dans une famille chargée à la main (D7). `undefined` : la police
 * du système, qui prend sa graisse.
 */
export function fontFamilyOf(family: string, weight: number): string | undefined {
  switch (family) {
    case 'display':
      return 'GasoekOne';
    case 'tile':
      return 'FredokaSemiCondensed-Bold';
    case 'heading':
      if (weight >= 700) return 'Fredoka-Bold';
      return weight >= 600 ? 'Fredoka-SemiBold' : 'Fredoka-Medium';
    default:
      return undefined;
  }
}

export type DesignTextStyle = {
  fontFamily?: string;
  fontWeight?: '400' | '500' | '600' | '700';
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

/** Une graisse que le design donne à un style le temps d'un état : l'onglet courant, un compteur. */
export type TextWeight = 400 | 500 | 600 | 700;

/**
 * Le style d'un texte du système à la taille `fontScale` du système, plafonnée
 * selon sa catégorie : taille, hauteur de ligne et approche grandissent du même
 * facteur, cf. `scaledType`. `weight` remplace la graisse du style, jamais sa
 * taille.
 */
export function textStyle(
  variant: TextVariant,
  fontScale: number,
  weight?: TextWeight,
): DesignTextStyle {
  const style: (typeof TYPE)[TextVariant] = TYPE[variant];
  const cap = CATEGORY_MAX_FONT_MULTIPLIER[categoryOf(variant)];
  const scaled = scaledType(fontScale, cap, style.fontSize, style.lineHeight);
  const { lineHeight } = scaled;
  // La police d'affiche à la hauteur de capitales du design, cf. `DISPLAY_CAP_MATCH`.
  const fontSize =
    style.family === 'display'
      ? Math.round(scaled.fontSize * DISPLAY_CAP_MATCH * 100) / 100
      : scaled.fontSize;
  const result: DesignTextStyle = { fontSize, lineHeight };
  const fontWeight = weight ?? style.fontWeight;
  const fontFamily = fontFamilyOf(style.family, fontWeight);
  if (fontFamily) result.fontFamily = fontFamily;
  else result.fontWeight = String(fontWeight) as DesignTextStyle['fontWeight'];
  if ('letterSpacing' in style) {
    result.letterSpacing =
      Math.round(style.letterSpacing * (fontSize / style.fontSize) * 100) / 100;
  }
  if ('textTransform' in style) result.textTransform = style.textTransform;
  return result;
}

/**
 * La largeur de chaque ligne de la copie invisible, par son texte : un texte
 * par ligne, ses espaces et son retour à la ligne retirés.
 */
export function lineWidths(
  lines: readonly { text: string; width: number }[],
): ReadonlyMap<string, number> {
  const widths = new Map<string, number>();
  for (const line of lines) {
    const text = line.text.trim();
    if (text) widths.set(text, Math.max(widths.get(text) ?? 0, line.width));
  }
  return widths;
}

/** Deux relevés de `lineWidths` égaux, texte pour texte. */
export function sameWidths(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [text, width] of a) if (b.get(text) !== width) return false;
  return true;
}
