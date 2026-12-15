import { isMainCaseKey } from '@bento-pop/supabase-mobile/bento';
import { cleanTitle } from './text';

/**
 * La feuille d'une case touchée : ce qu'elle dit de l'item. Chantier 53, cf.
 * `docs/UX-53-SAVOIR-PLUS-CASE.md`.
 *
 * Pur, sans stockage, sans client et sans `react-native` : les tests le lisent
 * sous `node:test`. Tout vient du catalogue, l'app n'appelle aucun service et
 * n'ouvre aucune recherche : le texte d'une fiche est écrit par l'équipe, ou par
 * la passe de la semaine (`docs/MON-BENTO-POP-CATALOG.md` §17).
 */

/** Ce qu'il faut savoir d'une case remplie pour en faire la feuille. */
export type SheetCase = {
  /** La clé de la case : celle d'une des six, ou celle d'une case d'édition. */
  key: string;
  /** « Film », ou la question d'une édition. */
  prompt: string;
};

export type SheetItem = {
  title: string;
  subtitle?: string | null;
  /** `film`, `person`, `place`… ; `null` quand la base ne le dit pas. */
  typeKey?: string | null;
  /** Deux phrases qui disent qui c'est ; absentes tant que la passe n'est pas venue. */
  about?: string | null;
};

/**
 * Le titre affiché : nettoyé comme sur la case, avec repli sur le titre brut
 * quand il n'est qu'entre parenthèses ou crochets. La case montre alors une
 * ligne vide, la feuille ne peut pas.
 */
export function sheetTitle(item: SheetItem): string {
  return cleanTitle(item.title) || item.title.trim();
}

/**
 * Le sous-titre affiché, en entier : c'est lui que la case coupe. Celui d'une
 * personne commence par un nom commun écrit en minuscules au back-office
 * (« chanteuse japonaise ») et prend sa majuscule ; celui des autres est un nom
 * propre ou une année, et se lit tel quel (« thatgamecompany »).
 */
export function sheetSubtitle(item: SheetItem): string | null {
  const text = item.subtitle?.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (item.typeKey !== 'person') return text;
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
}

/**
 * Le texte de la fiche, ou `null` : la feuille se lit alors avec le nom, le
 * sous-titre et l'image, sans annoncer qu'il manque quelque chose.
 */
export function sheetAbout(item: SheetItem): string | null {
  return item.about?.trim() || null;
}

/** Ce qu'un lecteur d'écran dit d'une case qui ouvre sa feuille, à la lecture. */
export const TILE_VIEW_HINT = 'Ouvre sa fiche';

/** Le texte est assez agrandi pour que la feuille se réorganise. */
export function isLargeText(fontScale: number): boolean {
  return fontScale >= 1.6;
}

/**
 * La hauteur de l'image : elle cède la place au texte agrandi et sur un petit
 * iPhone (667 points de haut), où elle aurait poussé les deux phrases hors de
 * l'écran. Sans image, il ne reste qu'une initiale : le bandeau suffit.
 */
export function heroHeight(windowHeight: number, fontScale: number, hasImage: boolean): number {
  if (!hasImage) return 120;
  const short = windowHeight < 700;
  if (isLargeText(fontScale)) return short ? 120 : 150;
  return short ? 168 : 224;
}

/** L'image entière, au plus grand dans sa boîte, sans la recadrer. */
export function containedSize(
  box: { width: number; height: number },
  ratio: number,
): { width: number; height: number } {
  const width = Math.min(box.width, box.height * ratio);
  return { width, height: width / ratio };
}

/**
 * Qui d'autre l'a choisi, ou `null` quand personne : « Dans 1 autre bento »,
 * « Dans 9 autres bentos ». Les espaces autour du nombre ne se coupent pas.
 */
export function otherBentosLabel(count: number, capped = false): string | null {
  if (count <= 0) return null;
  const than = capped ? 'plus de ' : '';
  return `Dans ${than}${count} ${count > 1 ? 'autres bentos' : 'autre bento'}`;
}

/** La même ligne à l'oreille : elle mène à Trouver, le titre déjà écrit. */
export function otherBentosAccessibilityLabel(
  item: SheetItem,
  count: number,
  capped = false,
): string {
  const label = otherBentosLabel(count, capped)?.replace(/ /g, ' ') ?? '';
  return `${label} avec ${sheetTitle(item)}. Voir lesquels`;
}

/**
 * Le sur-titre de la feuille, à côté de la puce de la case : de qui est ce
 * choix, ou, dans un bento d'édition, la question à laquelle il répond et que la
 * case coupe souvent.
 */
export function sheetEyebrow(meta: SheetCase, pseudo: string, isOwn: boolean): string {
  if (!isMainCaseKey(meta.key)) return meta.prompt;
  return isOwn ? 'Ton choix' : `Le choix de @${pseudo}`;
}

/** Le sur-titre et sa puce, lus ensemble : « Film. Le choix de @alice ». */
export function sheetEyebrowAccessibilityLabel(
  meta: SheetCase,
  pseudo: string,
  isOwn: boolean,
): string {
  const eyebrow = sheetEyebrow(meta, pseudo, isOwn);
  return isMainCaseKey(meta.key) ? `${meta.prompt}. ${eyebrow}` : eyebrow;
}

/**
 * Le titre au-dessus du pourquoi : « Son pourquoi » ne dirait pas de qui, la
 * feuille cachant l'en-tête de la page.
 */
export function sheetWhyTitle(pseudo: string, isOwn: boolean): string {
  return isOwn ? 'Ton pourquoi' : `Le pourquoi de @${pseudo}`;
}
